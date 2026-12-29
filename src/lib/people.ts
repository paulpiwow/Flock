import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import type { ActiveUser } from "@/lib/auth";
import type { Named } from "@/lib/names";
import { NAME_SELECT, byLastName, displayName, groupLabel } from "@/lib/names";
import { createRecoveryToken, deleteAuthUser } from "@/lib/supabase/admin";

/**
 * People & roles management (RS only, hall-scoped). Promote a student to CGL,
 * appoint a co-RS, or demote back — no manual DB edits. You can never change
 * your OWN role here (prevents a hall locking out its last RS).
 */

function assertAdmin(user: ActiveUser) {
  if (user.role !== "ADMIN") throw new Error("Admin only.");
}

/** When someone stops leading, free their groups (delete if empty). */
async function freeLedGroups(
  tx: Prisma.TransactionClient,
  hallId: string,
  userId: string,
) {
  const led = await tx.group.findMany({
    where: { hallId, leaderId: userId },
    select: { id: true, _count: { select: { members: true } } },
  });
  for (const g of led) {
    if (g._count.members === 0) {
      await tx.group.delete({ where: { id: g.id } });
    } else {
      await tx.group.update({ where: { id: g.id }, data: { leaderId: null } });
    }
  }
}

export async function getPeople(user: ActiveUser) {
  assertAdmin(user);
  const [admins, leaders, students, pending, groups] = await Promise.all([
    prisma.user.findMany({
      where: { hallId: user.hallId, role: "ADMIN", isActive: true },
      select: { id: true, ...NAME_SELECT },
    }),
    prisma.user.findMany({
      where: {
        hallId: user.hallId,
        role: "LEADER",
        isActive: true,
        approvedAt: { not: null },
      },
      select: { id: true, ...NAME_SELECT },
    }),
    prisma.user.findMany({
      where: {
        hallId: user.hallId,
        role: "MEMBER",
        isActive: true,
        approvedAt: { not: null },
      },
      select: {
        id: true,
        groupId: true,
        ...NAME_SELECT,
        group: {
          select: { name: true, leader: { select: NAME_SELECT } },
        },
      },
    }),
    // Awaiting the RS's approval (no access yet). Show email so the RS can vet it.
    prisma.user.findMany({
      where: {
        hallId: user.hallId,
        isActive: true,
        approvedAt: null,
        role: { not: "ADMIN" },
      },
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, ...NAME_SELECT },
    }),
    prisma.group.findMany({
      where: { hallId: user.hallId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        leaderId: true,
        leader: { select: NAME_SELECT },
      },
    }),
  ]);

  const leadsAGroup = new Set(
    groups.filter((g) => g.leaderId).map((g) => g.leaderId as string),
  );

  // CGL groups the RS can drop a student into.
  const groupOptions = groups
    .map((g) => ({ id: g.id, label: groupLabel(g.leader, g.name) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // Each row carries the display name plus the raw first/last (for the RS
  // edit-name sheet's prefill).
  const person = <T extends { id: string } & Named>(u: T) => ({
    id: u.id,
    name: displayName(u),
    firstName: u.firstName,
    lastName: u.lastName,
  });

  return {
    pending: pending.map((p) => ({ ...person(p), email: p.email })),
    admins: [...admins].sort(byLastName).map(person),
    cgls: [...leaders].sort(byLastName).map((l) => ({
      ...person(l),
      groupName: leadsAGroup.has(l.id) ? groupLabel(l) : null,
    })),
    students: [...students].sort(byLastName).map((s) => ({
      ...person(s),
      groupId: s.groupId,
      groupName: s.group ? groupLabel(s.group.leader, s.group.name) : null,
    })),
    groupOptions,
  };
}

/** RS adds a no-login student to the hall roster, optionally into a CGL's group. */
export async function addStudent(
  user: ActiveUser,
  firstName: string,
  lastName: string,
  groupId?: string | null,
) {
  assertAdmin(user);
  const gid = await resolveHallGroup(user.hallId, groupId);
  await prisma.user.create({
    data: {
      firstName,
      lastName,
      role: "MEMBER",
      hallId: user.hallId,
      groupId: gid,
      // RS-created and pre-approved — they never sign in, so there's no gate.
      approvedAt: new Date(),
    },
  });
}

/** RS moves a student into a CGL's group (null = unassign). Hall-scoped. */
export async function assignStudent(
  user: ActiveUser,
  studentId: string,
  groupId: string | null,
) {
  assertAdmin(user);
  const student = await prisma.user.findFirst({
    where: { id: studentId, hallId: user.hallId, role: "MEMBER" },
    select: { id: true },
  });
  if (!student) throw new Error("Student not found on this hall.");
  const gid = await resolveHallGroup(user.hallId, groupId);
  await prisma.user.update({ where: { id: student.id }, data: { groupId: gid } });
}

/** Validate a group id belongs to the hall; returns the id or null. */
async function resolveHallGroup(
  hallId: string,
  groupId?: string | null,
): Promise<string | null> {
  if (!groupId) return null;
  const group = await prisma.group.findFirst({
    where: { id: groupId, hallId },
    select: { id: true },
  });
  if (!group) throw new Error("That group isn't on your hall.");
  return group.id;
}

/** RS approves a pending signup on their hall — grants access. */
export async function approveUser(user: ActiveUser, targetId: string) {
  assertAdmin(user);
  const target = await prisma.user.findFirst({
    where: { id: targetId, hallId: user.hallId, approvedAt: null },
    select: { id: true, role: true, ...NAME_SELECT },
  });
  if (!target) throw new Error("Not found or already approved.");

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { approvedAt: new Date() },
    });
    // A CGL leads exactly one group. Create it on approval (if they don't have
    // one yet) so the RS can assign students straight to them — no separate
    // "make a group" step. The group is named after the CGL.
    if (target.role === "LEADER") {
      const existing = await tx.group.findFirst({
        where: { hallId: user.hallId, leaderId: target.id },
        select: { id: true },
      });
      if (!existing) {
        await tx.group.create({
          data: {
            hallId: user.hallId,
            name: groupLabel(target),
            leaderId: target.id,
          },
        });
      }
    }
  });
}

/**
 * RS removes a non-admin account (pending OR approved) — fully deletes it:
 * app row + Supabase login. Frees any group they led. Used by both "Deny" on a
 * pending signup and "Remove" on an approved member (e.g. an accidental approve).
 */
export async function removeUser(user: ActiveUser, targetId: string) {
  assertAdmin(user);
  if (targetId === user.id) throw new Error("You can't remove yourself.");
  const target = await prisma.user.findFirst({
    where: { id: targetId, hallId: user.hallId, role: { not: "ADMIN" } },
    select: { id: true },
  });
  if (!target) throw new Error("Person not found (demote an RS first).");
  // Remove their login too (best-effort — needs SUPABASE_SERVICE_ROLE_KEY).
  await deleteAuthUser(target.id).catch(() => {});
  await prisma.$transaction(async (tx) => {
    await freeLedGroups(tx, user.hallId, target.id);
    await tx.user.delete({ where: { id: target.id } });
  });
}

/** Demote a CGL or co-RS back to student. Their group is freed / deleted if empty. */
export async function demoteToStudent(user: ActiveUser, targetId: string) {
  assertAdmin(user);
  if (targetId === user.id) throw new Error("You can't change your own role.");
  const target = await prisma.user.findFirst({
    where: {
      id: targetId,
      hallId: user.hallId,
      role: { in: ["LEADER", "ADMIN"] },
    },
    select: { id: true },
  });
  if (!target) throw new Error("Person not found on this hall.");

  await prisma.$transaction(async (tx) => {
    await freeLedGroups(tx, user.hallId, targetId);
    await tx.user.update({
      where: { id: targetId },
      data: { role: "MEMBER", groupId: null },
    });
  });
}

/**
 * RS mints a password-reset link for someone on their hall — for when the
 * reset email lands in junk (or never arrives). The RS texts the link; the
 * student opens it and sets a new password. One-time use, expires ~1 hour.
 */
export async function passwordResetLink(
  user: ActiveUser,
  targetId: string,
  origin: string,
): Promise<{ link: string; name: string }> {
  assertAdmin(user);
  const target = await prisma.user.findFirst({
    where: { id: targetId, hallId: user.hallId, isActive: true },
    select: { email: true, ...NAME_SELECT },
  });
  if (!target) throw new Error("Person not found on this hall.");
  if (!target.email) throw new Error("This person has no login to reset.");

  const tokenHash = await createRecoveryToken(target.email);
  if (!tokenHash) {
    throw new Error(
      "Reset links aren't set up yet (missing SUPABASE_SERVICE_ROLE_KEY).",
    );
  }

  const url = new URL("/auth/confirm", origin);
  url.searchParams.set("token_hash", tokenHash);
  url.searchParams.set("type", "recovery");
  url.searchParams.set("next", "/reset-password");
  return { link: url.toString(), name: displayName(target) };
}

/**
 * RS corrects someone's real name (e.g. a troll entry from the name prompt).
 * Writes the first/last columns — the name shown everywhere in the app — which
 * also means the one-time prompt won't ask them again. Any group they lead is
 * relabeled to match.
 */
export async function renameUser(
  user: ActiveUser,
  targetId: string,
  firstName: string,
  lastName: string,
) {
  assertAdmin(user);
  const target = await prisma.user.findFirst({
    where: { id: targetId, hallId: user.hallId },
    select: { id: true, username: true },
  });
  if (!target) throw new Error("Person not found on this hall.");

  await prisma.$transaction([
    prisma.user.update({
      where: { id: target.id },
      data: { firstName, lastName },
    }),
    prisma.group.updateMany({
      where: { hallId: user.hallId, leaderId: target.id },
      data: { name: groupLabel({ username: target.username, firstName, lastName }) },
    }),
  ]);
}

import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import type { Group, Hall, User } from "@prisma/client";

// hall is null while a user is PENDING (signed up, not yet bound to a hall).
export type CurrentUser = User & { hall: Hall | null; group: Group | null };
// A user guaranteed to be bound to a hall (past the pending gate).
export type ActiveUser = CurrentUser & { hall: Hall; hallId: string };

/** Resolve a hall from a join code (the credential that binds membership). */
async function hallFromCode(code: unknown): Promise<Hall | null> {
  const joinCode = String(code ?? "").trim().toUpperCase();
  if (!joinCode) return null;
  return prisma.hall.findUnique({ where: { joinCode } });
}

/**
 * RS allowlist — comma-separated emails in the RS_EMAILS env var. Any account
 * whose email is on this list is auto-promoted to ADMIN (RS) on login, so RSs
 * are made by editing one env var instead of running a script. We only ever
 * upgrade from the list, never demote — removing someone stays deliberate.
 */
function emailInList(email: string, raw: string | undefined): boolean {
  const allow = (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allow.includes(email.trim().toLowerCase());
}

function isRsEmail(email: string): boolean {
  return emailInList(email, process.env.RS_EMAILS);
}

/**
 * Super-admin allowlist — comma-separated emails in SUPER_ADMIN_EMAILS. A super
 * admin is an RS who can also create new halls (the in-app "Halls" screen). They
 * are always treated as ADMIN, so adding an email here provisions an RS too.
 */
export function isSuperAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  return emailInList(email, process.env.SUPER_ADMIN_EMAILS);
}

/** Either allowlist grants RS (ADMIN) rights on login. */
function shouldBeAdmin(email: string): boolean {
  return isRsEmail(email) || isSuperAdmin(email);
}

/**
 * Resolve the signed-in Supabase user to our app User row, creating it on
 * first login (id mirrors the Supabase auth uid). Only CGLs and RSs log in, so
 * a brand-new signup defaults to LEADER (CGL) — pending until the RS approves —
 * while allowlisted emails become ADMIN (RS). Students never sign in; the RS
 * creates them as no-login roster records. New users bind to a hall via the
 * join code they entered at signup. Returns null if signed out.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.email) return null;

  const existing = await prisma.user.findUnique({
    where: { id: authUser.id },
    include: { hall: true, group: true },
  });
  if (existing) {
    // Auto-promote allowlisted RS accounts (upgrade only — never demote).
    if (existing.role !== "ADMIN" && shouldBeAdmin(authUser.email)) {
      return prisma.user.update({
        where: { id: existing.id },
        data: { role: "ADMIN" },
        include: { hall: true, group: true },
      });
    }
    return existing;
  }

  // First login for this account — create the app User row.
  const username =
    (authUser.user_metadata?.username as string | undefined)?.trim() ||
    authUser.email.split("@")[0];
  // Bind by the join code entered at signup. Forging this only ever binds to a
  // hall whose secret code you already know, so the code stays the real gate.
  const hall = await hallFromCode(authUser.user_metadata?.hallCode);

  try {
    return await prisma.user.create({
      data: {
        id: authUser.id,
        email: authUser.email,
        username,
        role: shouldBeAdmin(authUser.email) ? "ADMIN" : "LEADER",
        hallId: hall?.id ?? null,
      },
      include: { hall: true, group: true },
    });
  } catch (e) {
    // A concurrent first-login request may have created it already (P2002).
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      const created = await prisma.user.findUnique({
        where: { id: authUser.id },
        include: { hall: true, group: true },
      });
      if (created) return created;
    }
    throw e;
  }
});

/** Redirects to login when signed out. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return user;
}

/**
 * The main guard for app pages: signed in AND bound to a hall AND active.
 * Pending users are sent to /join; deactivated users are signed back out.
 */
export async function requireActiveUser(): Promise<ActiveUser> {
  const user = await requireUser();
  if (!user.isActive) redirect("/");
  // Students have no login in the leaders-only app. A MEMBER with a live session
  // (e.g. a demoted CGL) gets a friendly "leaders only" screen, not the app.
  if (user.role === "MEMBER") redirect("/leaders-only");
  if (!user.hall || !user.hallId) redirect("/join");
  // Bound to a hall but the RS hasn't approved them yet — no access. RSs (ADMIN)
  // are the approvers, so they're exempt from the gate.
  if (user.role !== "ADMIN" && !user.approvedAt) redirect("/pending");
  return user as ActiveUser;
}

/** Guard for hall-management pages: an active RS whose email is a super admin. */
export async function requireSuperAdmin(): Promise<ActiveUser> {
  const user = await requireActiveUser();
  if (!isSuperAdmin(user.email)) redirect("/home");
  return user;
}

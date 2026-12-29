import "server-only";
import { prisma } from "@/lib/prisma";
import { isSuperAdmin, type ActiveUser } from "@/lib/auth";
import { normalizeCode } from "@/lib/codes";

const CODE_RE = /^[A-Z0-9][A-Z0-9-]{2,19}$/;

/**
 * Hall settings an RS manages. The join code is the credential a new CGL types
 * at signup to bind to this hall — the RS sets it here and shares it with them.
 */

/** The RS's hall name + current join code. */
export async function getHallCode(user: ActiveUser) {
  const hall = await prisma.hall.findUnique({
    where: { id: user.hallId },
    select: { name: true, joinCode: true },
  });
  return { name: hall?.name ?? "", joinCode: hall?.joinCode ?? null };
}

/** RS sets their hall's join code. Normalized, format-checked, hall-unique. */
export async function setHallCode(user: ActiveUser, raw: string): Promise<string> {
  if (user.role !== "ADMIN") throw new Error("Admin only.");
  const code = normalizeCode(raw);
  if (!CODE_RE.test(code)) {
    throw new Error("Use 3–20 letters, numbers, or dashes.");
  }
  // No other hall may share it (the code uniquely points to one hall at signup).
  const clash = await prisma.hall.findFirst({
    where: { joinCode: code, id: { not: user.hallId } },
    select: { id: true },
  });
  if (clash) throw new Error("That code is taken — try another.");

  await prisma.hall.update({
    where: { id: user.hallId },
    data: { joinCode: code },
  });
  return code;
}

/**
 * Super-admin hall management. A super admin stands up new halls in-app: they
 * create the Hall row + its first join code, then hand that code to the incoming
 * RS (whose email goes on RS_EMAILS) so he can sign up and bind to it.
 */

/** Every hall with its code and a headcount — the super admin's overview. */
export async function listHalls(user: ActiveUser) {
  if (!isSuperAdmin(user.email)) throw new Error("Super admin only.");
  return prisma.hall.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      joinCode: true,
      _count: { select: { users: true, groups: true } },
    },
  });
}

/** Super admin creates a new hall with a name + first join code. */
export async function createHall(
  user: ActiveUser,
  rawName: string,
  rawCode: string,
) {
  if (!isSuperAdmin(user.email)) throw new Error("Super admin only.");

  const name = rawName.trim();
  if (name.length < 2 || name.length > 40) {
    throw new Error("Hall name must be 2–40 characters.");
  }
  const code = normalizeCode(rawCode);
  if (!CODE_RE.test(code)) {
    throw new Error("Code: 3–20 letters, numbers, or dashes.");
  }

  // Names and codes are both hall-unique (the code points to exactly one hall).
  const nameClash = await prisma.hall.findFirst({
    where: { name },
    select: { id: true },
  });
  if (nameClash) throw new Error("A hall with that name already exists.");
  const codeClash = await prisma.hall.findFirst({
    where: { joinCode: code },
    select: { id: true },
  });
  if (codeClash) throw new Error("That code is taken — try another.");

  return prisma.hall.create({
    data: { name, joinCode: code },
    select: { id: true, name: true, joinCode: true },
  });
}

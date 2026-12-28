import "server-only";
import { prisma } from "@/lib/prisma";
import type { ActiveUser } from "@/lib/auth";
import { normalizeCode } from "@/lib/codes";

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
  if (!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(code)) {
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

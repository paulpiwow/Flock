"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireActiveUser } from "@/lib/auth";
import { setHallCode, createHall } from "@/lib/hall";
import { normalizeCode } from "@/lib/codes";

export type JoinState = { error?: string };

export type SetCodeState = { error?: string; saved?: number; code?: string };

export type CreateHallState = {
  error?: string;
  created?: { name: string; code: string };
};

/** Super admin creates a new hall + its first join code. */
export async function createHallAction(
  _prev: CreateHallState,
  formData: FormData,
): Promise<CreateHallState> {
  const user = await requireActiveUser();
  try {
    const hall = await createHall(
      user,
      String(formData.get("name") ?? ""),
      String(formData.get("code") ?? ""),
    );
    revalidatePath("/halls");
    return { created: { name: hall.name, code: hall.joinCode ?? "" } };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't create hall." };
  }
}

/** RS sets/rotates their hall's join code (the code new CGLs sign up with). */
export async function setJoinCodeAction(
  _prev: SetCodeState,
  formData: FormData,
): Promise<SetCodeState> {
  const user = await requireActiveUser();
  try {
    const code = await setHallCode(user, String(formData.get("code") ?? ""));
    revalidatePath("/join-code");
    return { saved: Date.now(), code };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save." };
  }
}

/** Bind the current (pending) user to a hall using its join code. */
export async function joinHall(
  _prev: JoinState,
  formData: FormData,
): Promise<JoinState> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.hallId) redirect("/home"); // already bound

  const code = normalizeCode(formData.get("hallCode"));
  if (!code) return { error: "Enter your hall code." };

  const hall = await prisma.hall.findUnique({ where: { joinCode: code } });
  if (!hall) {
    return { error: "That hall code isn't right — check with your RS." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { hallId: hall.id },
  });

  redirect("/home");
}

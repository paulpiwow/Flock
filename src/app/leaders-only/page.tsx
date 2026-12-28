import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { SheepMark } from "@/components/SheepMark";
import { SignOutButton } from "@/components/SignOutButton";

/**
 * Flock is a tool for RSs and CGLs — students don't log in. Anyone who lands
 * here with a MEMBER session (e.g. a demoted CGL) sees this instead of the app.
 */
export default async function LeadersOnlyPage() {
  const user = await requireUser(); // signed in
  if (user.role === "ADMIN" || user.role === "LEADER") redirect("/home");

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-flock-800 text-flock-50">
            <SheepMark className="h-10 w-10" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-flock-800">
            Flock is for leaders
          </h1>
          <p className="mt-2 text-sm text-muted">
            This app is for Resident Shepherds and Community Group Leaders. If you
            should have access, ask your RS.
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}

import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { getHallCode } from "@/lib/hall";
import { JoinCodeForm } from "@/components/JoinCodeForm";

export default async function JoinCodePage() {
  const user = await requireActiveUser();
  if (user.role !== "ADMIN") redirect("/home");

  const { name, joinCode } = await getHallCode(user);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-flock-800">Join Code</h1>
        <p className="text-sm text-muted">
          CGLs enter this code when they sign up to join {name || "your hall"}.
        </p>
      </div>

      <JoinCodeForm current={joinCode} />

      <p className="text-[11px] text-muted">
        Share it only with your CGLs. Changing it doesn&apos;t affect anyone
        already on your hall — it just changes what new CGLs type to join.
      </p>
    </section>
  );
}

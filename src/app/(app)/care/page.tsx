import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { requireActiveUser } from "@/lib/auth";
import { getMyGuysWithNotes, getHallStudentsWithNotes } from "@/lib/care";
import { displayName, groupLabel } from "@/lib/names";

function fmtDate(d: Date | null) {
  if (!d) return "No notes yet";
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default async function CarePage() {
  const user = await requireActiveUser();
  if (user.role === "MEMBER") notFound();

  // --- CGL: my guys ---
  if (user.role === "LEADER") {
    const { group, guys } = await getMyGuysWithNotes(user);
    return (
      <section className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-flock-800">
            Spiritual Summaries
          </h1>
          <p className="text-sm text-muted">
            {group ? groupLabel(user) : "Your group"} · tap a guy to
            add a note
          </p>
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
          {guys.map((g) => (
            <li key={g.id}>
              <Link
                href={`/care/${g.id}`}
                className="flex items-center justify-between px-4 py-3 active:bg-flock-50"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {g.name}
                  </p>
                  <p className="text-xs text-muted">
                    {g.noteCount} note{g.noteCount === 1 ? "" : "s"} · last{" "}
                    {fmtDate(g.lastNote)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  // --- RS: browse all students ---
  const students = await getHallStudentsWithNotes(user);

  return (
    <section className="space-y-6">
      <h1 className="text-xl font-bold text-flock-800">Spiritual Summaries</h1>

      {/* Browse all students */}
      <div>
        <h2 className="mb-2 text-sm font-semibold text-foreground">
          All students ({students.length})
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
          {students.map((s) => (
            <li key={s.id}>
              <Link
                href={`/care/${s.id}`}
                className="flex items-center justify-between px-4 py-2.5 active:bg-flock-50"
              >
                <span className="text-sm text-foreground">{displayName(s)}</span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  {s.noteCount} note{s.noteCount === 1 ? "" : "s"}
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

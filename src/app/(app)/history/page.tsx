import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { getAttendanceHistory } from "@/lib/attendance";

function fmt(d: Date) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function HistoryPage() {
  const user = await requireActiveUser();
  if (user.role !== "ADMIN") redirect("/home");

  const { weeks, groups } = await getAttendanceHistory(user);

  if (weeks.length === 0) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-bold text-flock-800">Attendance History</h1>
        <p className="rounded-card border border-dashed border-border bg-flock-50 px-4 py-6 text-center text-sm text-muted">
          No attendance recorded yet.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-flock-800">Attendance History</h1>
        <p className="text-sm text-muted">Students present each week, by group.</p>
      </div>

      {/* Per-group breakdown: who was present / absent each week */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Names by group</h2>
        {groups.map((g) => (
          <details key={g.id} className="rounded-card border border-border bg-surface">
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-foreground">
              {g.name}
            </summary>
            <div className="space-y-3 border-t border-border px-4 py-3">
              {weeks.map((w, i) => {
                const cell = g.byWeek[w.id];
                if (!cell) return null;
                return (
                  <div key={w.id} className="text-xs">
                    <p className="font-semibold text-muted">
                      Week {i + 1} · {fmt(w.date)}
                    </p>
                    <p className="mt-1 text-foreground">
                      <span className="font-medium text-flock-700">
                        Present ({cell.present.length}):
                      </span>{" "}
                      {cell.present.length ? cell.present.join(", ") : "—"}
                    </p>
                    <p className="mt-0.5 text-foreground">
                      <span className="font-medium text-absent">
                        Absent ({cell.absent.length}):
                      </span>{" "}
                      {cell.absent.length ? cell.absent.join(", ") : "—"}
                    </p>
                  </div>
                );
              })}
            </div>
          </details>
        ))}
      </div>

      <p className="text-center text-xs text-muted">
        Tap a group to see who was present or absent each week.
      </p>
    </section>
  );
}

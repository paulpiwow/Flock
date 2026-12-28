import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { getAttendanceHistory } from "@/lib/attendance";

function fmt(d: Date) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function HistoryPage() {
  const user = await requireActiveUser();
  if (user.role !== "ADMIN") redirect("/home");

  const { weeks, groups, totals } = await getAttendanceHistory(user);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-flock-800">Attendance History</h1>
        <p className="text-sm text-muted">Students present each week, by group.</p>
      </div>

      {weeks.length === 0 ? (
        <p className="rounded-card border border-dashed border-border bg-flock-50 px-4 py-6 text-center text-sm text-muted">
          No attendance recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <table className="border-collapse text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="sticky left-0 z-10 bg-surface px-3 py-2 text-left text-xs font-semibold text-muted">
                  Group
                </th>
                {weeks.map((w) => (
                  <th
                    key={w.id}
                    title={fmt(w.date)}
                    className="px-3 py-2 text-center text-xs font-semibold text-muted"
                  >
                    W{w.index}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id} className="border-b border-border">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-surface px-3 py-2 text-sm font-medium text-foreground">
                    {g.name}
                  </td>
                  {weeks.map((w) => (
                    <td key={w.id} className="px-3 py-2 text-center text-sm text-foreground">
                      {g.byWeek[w.id] === null ? (
                        <span className="text-muted/50">–</span>
                      ) : (
                        g.byWeek[w.id]
                      )}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t-2 border-border">
                <td className="sticky left-0 z-10 bg-surface px-3 py-2 text-sm font-semibold text-flock-800">
                  Hall total
                </td>
                {weeks.map((w) => (
                  <td
                    key={w.id}
                    className="px-3 py-2 text-center text-sm font-semibold text-flock-800"
                  >
                    {totals[w.id]}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <p className="text-center text-xs text-muted">
        Numbers = students present that week. Scroll sideways for more weeks.
      </p>
    </section>
  );
}

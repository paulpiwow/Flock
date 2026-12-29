import { requireSuperAdmin } from "@/lib/auth";
import { listHalls } from "@/lib/hall";
import { NewHallForm } from "@/components/NewHallForm";

export default async function HallsPage() {
  const user = await requireSuperAdmin();
  const halls = await listHalls(user);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-flock-800">Halls</h1>
        <p className="text-sm text-muted">
          Stand up a new hall, then hand its code to the incoming RS.
        </p>
      </div>

      <NewHallForm />

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">All halls</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
          {halls.map((h) => (
            <li
              key={h.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {h.name}
                </p>
                <p className="text-xs text-muted">
                  {h._count.users} {h._count.users === 1 ? "person" : "people"} ·{" "}
                  {h._count.groups} {h._count.groups === 1 ? "group" : "groups"}
                </p>
              </div>
              <span className="shrink-0 rounded-md bg-flock-100 px-2 py-1 text-xs font-bold tracking-widest text-flock-800">
                {h.joinCode ?? "— no code —"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

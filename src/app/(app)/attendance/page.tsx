import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import {
  getAllHallAttendance,
  getHallGroups,
  getSelfAttendance,
} from "@/lib/attendance";
import { SelfCheckInCard } from "@/components/SelfCheckInCard";
import { isCheckInOpen } from "@/lib/checkin";
import { cn } from "@/lib/cn";
import { byLastName, displayName } from "@/lib/names";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>;
}) {
  const user = await requireActiveUser();

  // CGLs manage attendance from their group screen.
  if (user.role === "LEADER") redirect("/group");

  // --- Student: self-check-in ---
  if (user.role === "MEMBER") {
    const { week, group, record } = await getSelfAttendance(user);
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-bold text-flock-800">Attendance</h1>
        {week ? (
          <SelfCheckInCard
            passageRef={week.passageRef}
            groupName={group?.name ?? null}
            leaderName={group?.leader ? displayName(group.leader) : null}
            hasGroup={!!user.groupId}
            open={isCheckInOpen()}
            selfReported={!!record?.selfReportedAt}
            confirmedStatus={record?.confirmedAt ? record.status : null}
          />
        ) : (
          <p className="text-sm text-muted">No meeting is set up yet.</p>
        )}
      </section>
    );
  }

  // --- RS: all-hall view ---
  const { group: groupId } = await searchParams;
  const [{ week, attended, absent, total }, groups] = await Promise.all([
    getAllHallAttendance(user, groupId),
    getHallGroups(user),
  ]);

  // One combined roster, alphabetized by last name, each flagged present or not.
  const roster = [
    ...attended.map((s) => ({ ...s, present: true })),
    ...absent.map((s) => ({ ...s, present: false })),
  ].sort(byLastName);

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-flock-800">Attendance</h1>
        {week && (
          <p className="text-sm text-muted">
            {week.passageRef} · {week.semester} · week {week.index}
          </p>
        )}
      </div>

      {/* Group filter tabs */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <FilterTab label="All groups" href="/attendance" active={!groupId} />
        {groups.map((g) => (
          <FilterTab
            key={g.id}
            label={g.name}
            href={`/attendance?group=${g.id}`}
            active={groupId === g.id}
          />
        ))}
      </div>

      {/* One bar per student — red = not here yet, turns white when present */}
      <ul className="space-y-1.5">
        {roster.map((s) => (
          <li
            key={s.id}
            className={cn(
              "rounded-lg px-4 py-2.5 text-sm font-medium transition-colors",
              s.present
                ? "border border-border bg-white text-foreground"
                : "bg-absent text-white",
            )}
          >
            {displayName(s)}
          </li>
        ))}
      </ul>

      <p className="text-center text-xs text-muted">
        {attended.length} of {total} present
        {groupId ? " in this group" : " on the hall"}
      </p>
    </section>
  );
}

function FilterTab({
  label,
  href,
  active,
}: {
  label: string;
  href: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "bg-flock-700 text-white"
          : "bg-flock-100 text-flock-700 hover:bg-flock-300/50",
      )}
    >
      {label}
    </Link>
  );
}


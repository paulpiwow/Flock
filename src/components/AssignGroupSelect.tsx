"use client";

import { useEffect, useState, useTransition } from "react";
import { assignStudentAction } from "@/lib/actions/people";

/** RS-only: a per-student dropdown that reassigns their group on change. */
export function AssignGroupSelect({
  studentId,
  groupId,
  groups,
}: {
  studentId: string;
  groupId: string | null;
  groups: { id: string; label: string }[];
}) {
  // Controlled, so the pick sticks immediately. (A plain form action would get
  // auto-reset by React after submitting, snapping the select back visually even
  // though the save succeeded.)
  const [value, setValue] = useState(groupId ?? "");
  const [pending, startTransition] = useTransition();

  // Follow the server's value if it changes elsewhere (e.g. the Groups screen).
  useEffect(() => {
    setValue(groupId ?? "");
  }, [groupId]);

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value;
    setValue(next); // instant UI update
    const data = new FormData();
    data.set("id", studentId);
    data.set("groupId", next);
    startTransition(() => assignStudentAction(data));
  }

  return (
    <select
      value={value}
      onChange={handleChange}
      disabled={pending}
      aria-label="Assign to group"
      className="max-w-[9rem] rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-foreground focus:border-flock-400 focus:outline-none disabled:opacity-60"
    >
      <option value="">No group</option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.label}
        </option>
      ))}
    </select>
  );
}

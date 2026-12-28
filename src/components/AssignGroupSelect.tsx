"use client";

import { useRef } from "react";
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
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={assignStudentAction}>
      <input type="hidden" name="id" value={studentId} />
      <select
        name="groupId"
        defaultValue={groupId ?? ""}
        onChange={() => formRef.current?.requestSubmit()}
        aria-label="Assign to group"
        className="max-w-[9rem] rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-foreground focus:border-flock-400 focus:outline-none"
      >
        <option value="">No group</option>
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.label}
          </option>
        ))}
      </select>
    </form>
  );
}

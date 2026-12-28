"use client";

import { useActionState, useEffect, useRef } from "react";
import { UserPlus } from "lucide-react";
import { addStudentAction, type AddStudentState } from "@/lib/actions/people";

/** RS-only: add a student to the roster by name, optionally into a CGL's group. */
export function AddStudentForm({
  groups,
}: {
  groups: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<AddStudentState, FormData>(
    addStudentAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the fields after a successful add so the RS can keep typing names.
  useEffect(() => {
    if (state.added) formRef.current?.reset();
  }, [state.added]);

  const field =
    "min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-flock-400 focus:outline-none";

  return (
    <form
      ref={formRef}
      action={action}
      className="mb-3 space-y-2 rounded-card border border-border bg-flock-50 p-3"
    >
      <div className="flex gap-2">
        <input name="firstName" placeholder="First name" required className={field} />
        <input name="lastName" placeholder="Last name" required className={field} />
      </div>
      <div className="flex gap-2">
        <select name="groupId" defaultValue="" className={field}>
          <option value="">No group yet</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-flock-700 px-3 py-2 text-sm font-semibold text-white hover:bg-flock-800 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" aria-hidden />
          Add
        </button>
      </div>
      {state.error && <p className="text-xs text-absent">{state.error}</p>}
    </form>
  );
}

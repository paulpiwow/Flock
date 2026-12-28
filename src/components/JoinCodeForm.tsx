"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { setJoinCodeAction, type SetCodeState } from "@/lib/actions/hall";

/** RS-only: show the hall's current join code and change it. */
export function JoinCodeForm({ current }: { current: string | null }) {
  const [state, action, pending] = useActionState<SetCodeState, FormData>(
    setJoinCodeAction,
    {},
  );
  const shown = state.code ?? current;

  return (
    <div className="space-y-3">
      <div className="rounded-card border border-border bg-flock-50 p-4 text-center">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          Current code
        </p>
        <p className="mt-1 text-2xl font-bold tracking-widest text-flock-800">
          {shown || "— none set —"}
        </p>
      </div>

      <form action={action} className="space-y-2">
        <label htmlFor="code" className="block text-sm font-medium text-foreground">
          Change code
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            name="code"
            defaultValue={current ?? ""}
            placeholder="e.g. OKLY-S26"
            className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm uppercase tracking-wide text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted focus:border-flock-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-lg bg-flock-700 px-4 py-2 text-sm font-semibold text-white hover:bg-flock-800 disabled:opacity-60"
          >
            Save
          </button>
        </div>
        {state.error && <p className="text-xs text-absent">{state.error}</p>}
        {state.saved && (
          <p className="flex items-center gap-1 text-xs font-medium text-flock-700">
            <Check className="h-3.5 w-3.5" aria-hidden />
            Saved.
          </p>
        )}
      </form>
    </div>
  );
}

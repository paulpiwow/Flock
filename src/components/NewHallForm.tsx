"use client";

import { useActionState, useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { createHallAction, type CreateHallState } from "@/lib/actions/hall";

/** Super-admin only: create a new hall with a name + its first join code. */
export function NewHallForm() {
  const [state, action, pending] = useActionState<CreateHallState, FormData>(
    createHallAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the inputs once a hall is created so the next one starts fresh.
  useEffect(() => {
    if (state.created) formRef.current?.reset();
  }, [state.created]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="name" className="block text-sm font-medium text-foreground">
          Hall name
        </label>
        <input
          id="name"
          name="name"
          placeholder="e.g. Hall 4"
          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-flock-400 focus:outline-none"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="code" className="block text-sm font-medium text-foreground">
          First join code
        </label>
        <input
          id="code"
          name="code"
          placeholder="e.g. OKLY-S26"
          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm uppercase tracking-wide text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted focus:border-flock-400 focus:outline-none"
        />
        <p className="text-[11px] text-muted">
          The RS can rotate this later from their own Join Code screen.
        </p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-flock-700 px-4 py-2 text-sm font-semibold text-white hover:bg-flock-800 disabled:opacity-60"
      >
        Create hall
      </button>

      {state.error && <p className="text-xs text-absent">{state.error}</p>}
      {state.created && (
        <div className="flex items-start gap-2 rounded-lg border border-flock-200 bg-flock-50 p-3 text-sm text-flock-800">
          <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            Created <strong>{state.created.name}</strong>. Give its RS the code{" "}
            <strong className="tracking-widest">{state.created.code}</strong> and
            add their email to <code>RS_EMAILS</code>.
          </span>
        </div>
      )}
    </form>
  );
}

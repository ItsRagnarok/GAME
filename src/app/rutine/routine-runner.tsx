"use client";

import Link from "next/link";
import { useActionState } from "react";
import { runRoutine, type RunState } from "@/app/actions";
import { button } from "@/components/ui";

export function RoutineRunner({ id }: { id: string }) {
  const [state, action, pending] = useActionState<RunState, FormData>(runRoutine, null);
  return (
    <div>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <button disabled={pending} className={button.secondary}>
          {pending ? "Rulează… (poate dura un minut)" : "Rulează acum"}
        </button>
      </form>
      {state && (
        <div
          className={`mt-3 whitespace-pre-line rounded-lg p-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}
        >
          {state.text}
          {state.ok && (
            <Link href="/aprobari" className="mt-2 block font-medium underline">
              Vezi ce a pus la aprobare →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

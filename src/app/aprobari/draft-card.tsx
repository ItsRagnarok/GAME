"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { approveDraft, rejectDraft } from "@/app/actions";
import { Badge, button } from "@/components/ui";

function Submit({ label, className, formAction }: { label: string; className: string; formAction: (f: FormData) => void }) {
  const { pending } = useFormStatus();
  return (
    <button formAction={formAction} disabled={pending} className={className}>
      {pending ? "Se salvează…" : label}
    </button>
  );
}

export function DraftCard({
  id,
  clientName,
  contact,
  channelLabel,
  reason,
  body,
  createdLabel,
}: {
  id: string;
  clientName: string;
  contact: string;
  channelLabel: string;
  reason: string;
  body: string;
  createdLabel: string;
}) {
  const [text, setText] = useState(body);
  const edited = text.trim() !== body.trim();

  return (
    <form className="rounded-xl border border-stone-200 bg-white p-4">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-stone-900">{clientName}</p>
        <Badge tone="blue">{channelLabel}</Badge>
        <span className="text-xs text-stone-400">{contact}</span>
        <span className="ml-auto text-xs text-stone-400">{createdLabel}</span>
      </div>
      <p className="mt-1 text-sm text-stone-500">
        <span className="font-medium text-stone-600">De ce:</span> {reason}
      </p>
      <textarea
        name="body"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={Math.min(10, Math.max(3, text.split("\n").length + 1))}
        className="mt-3 w-full resize-y rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm leading-relaxed text-stone-800 focus:border-stone-400 focus:bg-white focus:outline-none"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Submit
          formAction={approveDraft}
          label={edited ? "Aprobă varianta editată" : "Aprobă"}
          className={button.primary}
        />
        <Submit formAction={rejectDraft} label="Respinge" className={button.secondary} />
        {edited && (
          <button type="button" onClick={() => setText(body)} className={button.ghost}>
            Anulează modificările
          </button>
        )}
      </div>
    </form>
  );
}

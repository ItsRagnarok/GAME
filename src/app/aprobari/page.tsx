import { Suspense } from "react";
import { Badge, Card, Empty, Loading, PageHeader } from "@/components/ui";
import { CHANNEL_LABEL, DRAFT_STATUS_LABEL, fmtDateTime, relativeTime } from "@/lib/format";
import { readSnapshot } from "@/lib/store";
import { DraftCard } from "./draft-card";

export default function ApprovalsPage() {
  return (
    <>
      <PageHeader
        title="Aprobări"
        subtitle="Asistentul pregătește mesajele, tu decizi. Nimic nu pleacă la client fără aprobarea ta."
      />
      <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Prototip: aprobarea marchează mesajul ca aprobat și îl trece în istoric. Trimiterea reală pe WhatsApp, SMS
        sau email se conectează în etapa următoare.
      </p>
      <Suspense fallback={<Loading />}>
        <Queue />
      </Suspense>
    </>
  );
}

async function Queue() {
  const s = await readSnapshot();
  const now = new Date();
  const clients = new Map(s.clients.map((c) => [c.id, c]));
  const pending = s.drafts.filter((d) => d.status === "in_asteptare");
  const decided = s.drafts
    .filter((d) => d.status !== "in_asteptare")
    .sort((a, b) => (b.decided_at ?? "").localeCompare(a.decided_at ?? ""))
    .slice(0, 20);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        {pending.length ? (
          pending.map((d) => {
            const c = clients.get(d.client_id);
            return (
              <DraftCard
                key={d.id}
                id={d.id}
                clientName={c?.name ?? "Client necunoscut"}
                contact={(d.channel === "email" ? c?.email : c?.phone) ?? ""}
                channelLabel={CHANNEL_LABEL[d.channel]}
                reason={d.reason}
                body={d.body}
                createdLabel={`${d.created_by === "asistent" ? "Pregătit de asistent" : "Scris de tine"}, ${relativeTime(d.created_at, now)}`}
              />
            );
          })
        ) : (
          <Card>
            <Empty>Coada e goală. Cere-i asistentului să pregătească un mesaj sau rulează o rutină.</Empty>
          </Card>
        )}
      </div>

      {decided.length > 0 && (
        <Card title="Istoric" count={decided.length}>
          <ul className="divide-y divide-stone-100">
            {decided.map((d) => (
              <li key={d.id} className="py-3 text-sm first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-stone-900">{clients.get(d.client_id)?.name}</span>
                  <Badge tone={d.status === "aprobata" ? "green" : "stone"}>{DRAFT_STATUS_LABEL[d.status]}</Badge>
                  <span className="text-xs text-stone-400">
                    {CHANNEL_LABEL[d.channel]} · {d.decided_at && fmtDateTime(d.decided_at)}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-stone-600">{d.body}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

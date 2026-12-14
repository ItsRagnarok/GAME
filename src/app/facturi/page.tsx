import { Suspense } from "react";
import { markInvoicePaid } from "@/app/actions";
import { Badge, Card, Loading, PageHeader, button, type Tone } from "@/components/ui";
import { INVOICE_STATE_LABEL, count, daysOverdue, fmtDate, fmtRon, invoiceState, type InvoiceState } from "@/lib/format";
import { readSnapshot } from "@/lib/store";

const TONE: Record<InvoiceState, Tone> = { platita: "green", restanta: "red", neplatita: "amber" };

export default function InvoicesPage() {
  return (
    <>
      <PageHeader title="Facturi" subtitle="Ce ai de încasat și ce a trecut de scadență." />
      <Suspense fallback={<Loading />}>
        <Invoices />
      </Suspense>
    </>
  );
}

async function Invoices() {
  const s = await readSnapshot();
  const now = new Date();
  const clients = new Map(s.clients.map((c) => [c.id, c]));
  const rows = s.invoices
    .map((i) => ({ ...i, state: invoiceState(i, now) }))
    .sort((a, b) => {
      const rank = { restanta: 0, neplatita: 1, platita: 2 } as const;
      return rank[a.state] - rank[b.state] || a.due_at.localeCompare(b.due_at);
    });
  const sum = (st: InvoiceState) => rows.filter((r) => r.state === st).reduce((t, r) => t + r.amount_ron, 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {(["restanta", "neplatita", "platita"] as const).map((st) => (
          <div key={st} className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs text-stone-500">{INVOICE_STATE_LABEL[st]}</p>
            <p className="text-xl font-semibold tabular-nums text-stone-900">{fmtRon(sum(st))}</p>
          </div>
        ))}
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-stone-500">
              <tr>
                <th className="pb-2 font-medium">Număr</th>
                <th className="pb-2 font-medium">Client</th>
                <th className="pb-2 text-right font-medium">Sumă</th>
                <th className="pb-2 font-medium">Scadență</th>
                <th className="pb-2 font-medium">Stare</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 font-medium text-stone-900">{r.number}</td>
                  <td className="py-2.5">{clients.get(r.client_id)?.name}</td>
                  <td className="py-2.5 text-right tabular-nums">{fmtRon(r.amount_ron)}</td>
                  <td className="py-2.5">{fmtDate(r.due_at)}</td>
                  <td className="py-2.5">
                    <Badge tone={TONE[r.state]}>
                      {INVOICE_STATE_LABEL[r.state]}
                      {r.state === "restanta" && ` · ${count(daysOverdue(r, now), "zi", "zile")}`}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-right">
                    {!r.paid_at && (
                      <form action={markInvoicePaid}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className={button.ghost}>Marchează plătită</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

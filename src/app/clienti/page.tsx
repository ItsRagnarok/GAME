import { Suspense } from "react";
import { Badge, Loading, PageHeader } from "@/components/ui";
import { fmtRon, invoiceState } from "@/lib/format";
import { readSnapshot } from "@/lib/store";

export default function ClientsPage() {
  return (
    <>
      <PageHeader title="Clienți" subtitle="Persoane și firme cu care lucrați." />
      <Suspense fallback={<Loading />}>
        <Clients />
      </Suspense>
    </>
  );
}

async function Clients() {
  const s = await readSnapshot();
  const now = new Date();
  const clients = [...s.clients].sort((a, b) => a.name.localeCompare(b.name, "ro"));

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {clients.map((c) => {
        const jobs = s.jobs.filter((j) => j.client_id === c.id);
        const open = jobs.filter((j) => ["cerere_noua", "programata", "in_lucru"].includes(j.status)).length;
        const unpaid = s.invoices.filter((i) => i.client_id === c.id && !i.paid_at);
        const overdue = unpaid.some((i) => invoiceState(i, now) === "restanta");
        const owed = unpaid.reduce((sum, i) => sum + i.amount_ron, 0);
        return (
          <article key={c.id} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-stone-900">{c.name}</p>
              <Badge>{c.kind === "firma" ? "Firmă" : "Persoană fizică"}</Badge>
            </div>
            <p className="mt-1 text-sm text-stone-600">{c.phone}</p>
            {c.email && <p className="text-sm text-stone-600">{c.email}</p>}
            <p className="text-sm text-stone-500">
              {c.address}, {c.city}
            </p>
            {c.notes && <p className="mt-2 rounded-lg bg-stone-50 p-2 text-xs text-stone-600">{c.notes}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="blue">
                {jobs.length} {jobs.length === 1 ? "lucrare" : "lucrări"}, {open} deschise
              </Badge>
              {owed > 0 && <Badge tone={overdue ? "red" : "amber"}>De încasat: {fmtRon(owed)}</Badge>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

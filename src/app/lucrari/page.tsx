import Link from "next/link";
import { Suspense } from "react";
import { setJobStatus } from "@/app/actions";
import { STATUS_TONE } from "@/components/job-row";
import { Badge, Card, Empty, Loading, PageHeader, button } from "@/components/ui";
import { JOB_CATEGORY_LABEL, JOB_STATUS_LABEL, fmtDateTime, fmtRon } from "@/lib/format";
import { readSnapshot } from "@/lib/store";
import type { JobStatus } from "@/lib/types";

const STATUSES = Object.keys(JOB_STATUS_LABEL) as JobStatus[];

export default function JobsPage({ searchParams }: PageProps<"/lucrari">) {
  return (
    <>
      <PageHeader title="Lucrări" subtitle="Toate cererile și lucrările, de la prima cerere până la finalizare." />
      <Suspense fallback={<Loading />}>
        <Jobs searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Jobs({ searchParams }: Pick<PageProps<"/lucrari">, "searchParams">) {
  const { stare } = await searchParams;
  const filter = STATUSES.includes(stare as JobStatus) ? (stare as JobStatus) : null;
  const s = await readSnapshot();
  const clients = new Map(s.clients.map((c) => [c.id, c]));
  const jobs = s.jobs
    .filter((j) => !filter || j.status === filter)
    .sort((a, b) => (b.scheduled_at ?? b.created_at).localeCompare(a.scheduled_at ?? a.created_at));

  const tab = (href: string, label: string, active: boolean, n: number) => (
    <Link
      key={href}
      href={href}
      className={`rounded-full px-3 py-1 text-sm ${active ? "bg-stone-900 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100"}`}
    >
      {label} <span className="opacity-60">{n}</span>
    </Link>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {tab("/lucrari", "Toate", !filter, s.jobs.length)}
        {STATUSES.map((st) =>
          tab(`/lucrari?stare=${st}`, JOB_STATUS_LABEL[st], filter === st, s.jobs.filter((j) => j.status === st).length),
        )}
      </div>

      <Card>
        {jobs.length ? (
          <ul className="divide-y divide-stone-100">
            {jobs.map((j) => (
              <li key={j.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-stone-900">{j.title}</p>
                    <Badge tone={STATUS_TONE[j.status]}>{JOB_STATUS_LABEL[j.status]}</Badge>
                    <Badge>{JOB_CATEGORY_LABEL[j.category]}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-stone-500">
                    {clients.get(j.client_id)?.name} · {j.address}
                  </p>
                  <p className="mt-1 text-sm text-stone-600">{j.description}</p>
                  <p className="mt-1 text-xs text-stone-400">
                    {j.scheduled_at ? `Programare: ${fmtDateTime(j.scheduled_at)}` : "Neprogramată"}
                    {j.technician && ` · Tehnician: ${j.technician}`}
                    {j.estimate_ron !== null && ` · Estimare: ${fmtRon(j.estimate_ron)}`}
                  </p>
                </div>
                <form action={setJobStatus} className="flex shrink-0 items-center gap-2">
                  <input type="hidden" name="id" value={j.id} />
                  <select
                    name="status"
                    defaultValue={j.status}
                    aria-label="Starea lucrării"
                    className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {JOB_STATUS_LABEL[st]}
                      </option>
                    ))}
                  </select>
                  <button className={button.secondary}>Salvează</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nicio lucrare în această stare.</Empty>
        )}
      </Card>
    </div>
  );
}

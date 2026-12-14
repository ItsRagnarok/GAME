import Link from "next/link";
import { Suspense } from "react";
import { JobRow } from "@/components/job-row";
import { Badge, Card, Empty, Loading, PageHeader, button } from "@/components/ui";
import { buildBrief } from "@/lib/brief";
import { count, fmtLongDate, fmtRon, relativeTime } from "@/lib/format";
import { readSnapshot } from "@/lib/store";

export default function TodayPage() {
  return (
    <>
      <PageHeader
        title="Raportul zilei"
        subtitle="Ce s-a schimbat, ce ai azi și ce așteaptă un răspuns de la tine."
        action={
          <Link href="/asistent" className={button.primary}>
            Întreabă asistentul
          </Link>
        }
      />
      <Suspense fallback={<Loading />}>
        <Brief />
      </Suspense>
    </>
  );
}

function greeting(now: Date) {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Bucharest" }).format(now),
  );
  if (h < 11) return "Bună dimineața";
  if (h < 18) return "Bună ziua";
  return "Bună seara";
}

async function Brief() {
  const s = await readSnapshot();
  const now = new Date();
  const b = buildBrief(s, now);
  const client = (id: string) => b.clientsById.get(id);

  const stats = [
    { label: "Lucrări azi", value: b.today.length, href: "/lucrari" },
    { label: "Cereri noi", value: b.newRequests.length, href: "/lucrari?stare=cerere_noua" },
    { label: "Restanțe", value: fmtRon(b.overdueTotal), href: "/facturi" },
    { label: "De aprobat", value: b.pendingDrafts.length, href: "/aprobari" },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-stone-900 p-5 text-stone-100">
        <p className="text-sm text-stone-400">{fmtLongDate(now)}</p>
        <p className="mt-1 text-lg font-medium">
          {greeting(now)}! Ai {b.today.length} {b.today.length === 1 ? "lucrare" : "lucrări"} azi,{" "}
          {b.newRequests.length} {b.newRequests.length === 1 ? "cerere nouă" : "cereri noi"} de programat și{" "}
          {b.pendingDrafts.length} {b.pendingDrafts.length === 1 ? "mesaj pregătit" : "mesaje pregătite"} care
          așteaptă aprobarea ta.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((st) => (
            <Link key={st.label} href={st.href} className="rounded-lg bg-white/5 p-3 hover:bg-white/10">
              <p className="text-xl font-semibold text-white tabular-nums">{st.value}</p>
              <p className="text-xs text-stone-400">{st.label}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title="Programul de azi" count={b.today.length}>
            {b.today.length ? (
              <ul className="divide-y divide-stone-100">
                {b.today.map((j) => (
                  <JobRow key={j.id} job={j} client={client(j.client_id)} timeOnly />
                ))}
              </ul>
            ) : (
              <Empty>Nicio lucrare programată azi.</Empty>
            )}
          </Card>

          <Card title="Mâine" count={b.tomorrow.length}>
            {b.tomorrow.length ? (
              <ul className="divide-y divide-stone-100">
                {b.tomorrow.map((j) => (
                  <JobRow key={j.id} job={j} client={client(j.client_id)} timeOnly />
                ))}
              </ul>
            ) : (
              <Empty>Nimic programat mâine.</Empty>
            )}
          </Card>

          {b.inProgress.length > 0 && (
            <Card title="Lucrări în curs" count={b.inProgress.length}>
              <ul className="divide-y divide-stone-100">
                {b.inProgress.map((j) => (
                  <JobRow key={j.id} job={j} client={client(j.client_id)} />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card title="De aprobat" count={b.pendingDrafts.length}>
            {b.pendingDrafts.length ? (
              <ul className="space-y-3">
                {b.pendingDrafts.slice(0, 3).map((d) => (
                  <li key={d.id} className="text-sm">
                    <p className="font-medium text-stone-900">{client(d.client_id)?.name}</p>
                    <p className="text-stone-500">{d.reason}</p>
                  </li>
                ))}
                <li>
                  <Link href="/aprobari" className={button.secondary}>
                    Deschide coada de aprobări
                  </Link>
                </li>
              </ul>
            ) : (
              <Empty>Nimic de aprobat.</Empty>
            )}
          </Card>

          <Card title="Cereri noi, neprogramate" count={b.newRequests.length}>
            {b.newRequests.length ? (
              <ul className="space-y-3">
                {b.newRequests.map((j) => (
                  <li key={j.id} className="text-sm">
                    <p className="font-medium text-stone-900">{j.title}</p>
                    <p className="text-stone-500">
                      {client(j.client_id)?.name} · {relativeTime(j.created_at, now)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Toate cererile sunt programate.</Empty>
            )}
          </Card>

          <Card title="Facturi restante" count={b.overdue.length}>
            {b.overdue.length ? (
              <ul className="space-y-2">
                {b.overdue.map((i) => (
                  <li key={i.id} className="flex items-baseline justify-between gap-2 text-sm">
                    <span>
                      <span className="font-medium text-stone-900">{client(i.client_id)?.name}</span>{" "}
                      <span className="text-stone-500">{i.number}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="font-medium tabular-nums">{fmtRon(i.amount_ron)}</span>{" "}
                      <Badge tone="red">{count(i.days, "zi", "zile")}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nicio factură restantă.</Empty>
            )}
          </Card>

          <Card title="Ce s-a schimbat">
            {b.recent.length ? (
              <ul className="space-y-3">
                {b.recent.map((a) => (
                  <li key={a.id} className="text-sm">
                    <p className="text-stone-700">{a.text}</p>
                    <p className="text-xs text-stone-400">{relativeTime(a.created_at, now)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nicio noutate în ultima zi și jumătate.</Empty>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

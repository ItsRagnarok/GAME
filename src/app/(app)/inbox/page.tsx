import Link from "next/link";
import { Suspense } from "react";
import { approveDraft, rejectItem, resolveItem } from "@/app/actions";
import { Avatar, Badge, button, Card, Empty, Loading, PageHeader, type Tone } from "@/components/ui";
import { fmtDateTime, relativeTime } from "@/lib/format";
import { db } from "@/lib/store";
import type { Agent, InboxItem } from "@/lib/types";

const KIND: Record<InboxItem["kind"], { label: string; tone: Tone }> = {
  cerere: { label: "Cerere", tone: "blue" },
  predare: { label: "Predare", tone: "amber" },
  ciorna: { label: "Mesaj de aprobat", tone: "stone" },
};

const STATUS: Record<InboxItem["status"], { label: string; tone: Tone }> = {
  nou: { label: "Nou", tone: "amber" },
  rezolvat: { label: "Rezolvat", tone: "green" },
  aprobat: { label: "Aprobat", tone: "green" },
  respins: { label: "Respins", tone: "red" },
};

const FIELD_LABEL: Record<string, string> = {
  nume: "Nume",
  telefon: "Telefon",
  email: "Email",
  detalii: "Detalii",
  rezumat: "Rezumat",
  motiv: "Motiv",
  contact: "Contact",
  destinatar: "Către",
  canal: "Canal",
  subiect: "Subiect",
  adresa: "Adresă",
  interval_preferat: "Când",
  urgenta: "Urgență",
};

const VALUE_LABEL: Record<string, string> = {
  urgent: "urgent",
  in_cateva_zile: "în câteva zile",
  nu_e_urgent: "nu e urgent",
  whatsapp: "WhatsApp",
  sms: "SMS",
};

export default function InboxPage() {
  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle="Tot ce au produs agenții: cereri de la clienți, conversații predate ție și mesaje care așteaptă aprobarea."
      />
      <Suspense fallback={<Loading />}>
        <InboxList />
      </Suspense>
    </>
  );
}

async function InboxList() {
  const store = await db();
  const [items, agents] = await Promise.all([store.listInbox(), store.listAgents()]);
  const byId = new Map(agents.map((a) => [a.id, a]));
  const open = items.filter((i) => i.status === "nou");
  const done = items.filter((i) => i.status !== "nou").slice(0, 30);
  const now = new Date();
  return (
    <div className="space-y-6">
      <Card title="De rezolvat" count={open.length}>
        {open.length === 0 ? (
          <Empty>Nimic de rezolvat. Când un agent preia o cerere sau îți pregătește un mesaj, apare aici.</Empty>
        ) : (
          <ul className="space-y-3">
            {open.map((i) => (
              <Item key={i.id} item={i} agent={byId.get(i.agent_id)} now={now} />
            ))}
          </ul>
        )}
      </Card>
      {done.length > 0 && (
        <Card title="Istoric" count={done.length}>
          <ul className="space-y-3">
            {done.map((i) => (
              <Item key={i.id} item={i} agent={byId.get(i.agent_id)} now={now} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Item({ item, agent, now }: { item: InboxItem; agent?: Agent; now: Date }) {
  const open = item.status === "nou";
  const fields = Object.entries(item.fields).filter(([, v]) => v?.trim());
  return (
    <li className={`rounded-lg border p-4 ${open ? "border-stone-200" : "border-stone-100 bg-stone-50/60"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={KIND[item.kind].tone}>{KIND[item.kind].label}</Badge>
        {!open && <Badge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</Badge>}
        {item.source === "test" && <Badge>din test</Badge>}
        <span className="ml-auto text-xs text-stone-400" title={fmtDateTime(item.created_at)}>
          {relativeTime(item.created_at, now)}
        </span>
      </div>
      <p className="mt-2 font-medium text-stone-900">{item.title}</p>
      {agent && (
        <Link href={`/agenti/${agent.id}`} className="mt-1 inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-800">
          <Avatar name={agent.config.name} color={agent.config.color} size="sm" />
          {agent.config.name}
        </Link>
      )}
      {fields.length > 0 && (
        <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          {fields.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-stone-500">{FIELD_LABEL[k] ?? k}</dt>
              <dd className="whitespace-pre-wrap text-stone-800">{VALUE_LABEL[v] ?? v}</dd>
            </div>
          ))}
        </dl>
      )}

      {item.kind === "ciorna" && open ? (
        <form action={approveDraft} className="mt-3 space-y-2">
          <input type="hidden" name="id" value={item.id} />
          <textarea
            name="body"
            defaultValue={item.body ?? ""}
            aria-label="Textul mesajului"
            className="min-h-32 w-full rounded-lg border border-stone-200 p-3 text-sm focus:border-stone-400 focus:outline-none"
          />
          <p className="text-xs text-stone-500">
            Poți modifica textul înainte să-l aprobi. Atelier nu trimite mesaje singur: după aprobare îl copiezi și îl trimiți tu.
          </p>
          <div className="flex gap-2">
            <button className={button.primary}>Aprobă</button>
            <button formAction={rejectItem} className={button.secondary}>
              Respinge
            </button>
          </div>
        </form>
      ) : (
        item.body && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-white p-3 text-sm text-stone-700 ring-1 ring-stone-100">{item.body}</p>
      )}

      {item.kind !== "ciorna" && open && (
        <div className="mt-3 flex gap-2">
          <form action={resolveItem}>
            <input type="hidden" name="id" value={item.id} />
            <button className={button.primary}>Rezolvat</button>
          </form>
          <form action={rejectItem}>
            <input type="hidden" name="id" value={item.id} />
            <button className={button.ghost}>Respinge</button>
          </form>
        </div>
      )}
    </li>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { createAgentFromTemplate } from "@/app/actions";
import { Avatar, Badge, Loading, PageHeader } from "@/components/ui";
import { CAP_LABEL, effectiveCapabilities } from "@/lib/capabilities";
import { relativeTime } from "@/lib/format";
import { db } from "@/lib/store";
import { ALL_TEMPLATES } from "@/lib/templates";
import type { Agent } from "@/lib/types";

export default function AgentsPage() {
  return (
    <>
      <PageHeader
        title="Agenții tăi"
        subtitle="Fiecare agent face ce îi spui tu: îi scrii rolul, îi dai cunoștințe și alegi ce are voie să facă."
      />
      <Suspense fallback={<Loading />}>
        <AgentList />
      </Suspense>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-stone-900">Agent nou</h2>
        <p className="mt-1 text-sm text-stone-500">Pornește de la un șablon. Poți schimba orice după aceea.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ALL_TEMPLATES.map((t) => (
            <form key={t.id} action={createAgentFromTemplate}>
              <input type="hidden" name="template" value={t.id} />
              <button className="h-full w-full rounded-xl border border-dashed border-stone-300 bg-white p-4 text-left hover:border-stone-500 hover:bg-stone-50">
                <p className="font-medium text-stone-900">{t.id === "gol" ? "+ " : ""}{t.label}</p>
                <p className="mt-1 text-sm text-stone-500">{t.blurb}</p>
              </button>
            </form>
          ))}
        </div>
      </section>
    </>
  );
}

async function AgentList() {
  const store = await db();
  const [agents, inbox] = await Promise.all([store.listAgents(), store.listInbox()]);
  if (!agents.length) {
    return <p className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-500">Nu ai încă niciun agent. Alege un șablon mai jos.</p>;
  }
  const now = new Date();
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {agents.map((a) => (
        <AgentCard key={a.id} agent={a} pending={inbox.filter((i) => i.agent_id === a.id && i.status === "nou").length} now={now} />
      ))}
    </div>
  );
}

function AgentCard({ agent, pending, now }: { agent: Agent; pending: number; now: Date }) {
  const c = agent.config;
  const caps = Object.entries(effectiveCapabilities(c)).filter(([, on]) => on) as [keyof typeof CAP_LABEL, boolean][];
  return (
    <Link href={`/agenti/${agent.id}`} className="flex flex-col rounded-xl border border-stone-200 bg-white p-4 hover:border-stone-400">
      <div className="flex items-start gap-3">
        <Avatar name={c.name} color={c.color} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-stone-900">{c.name}</p>
          <p className="text-xs text-stone-400">modificat {relativeTime(agent.updated_at, now)}</p>
        </div>
      </div>
      {c.description && <p className="mt-3 text-sm text-stone-600">{c.description}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone={c.audience === "public" ? "blue" : "stone"}>{c.audience === "public" ? "Vorbește cu clienții" : "Intern"}</Badge>
        {agent.published && <Badge tone="green">Publicat</Badge>}
        {pending > 0 && <Badge tone="amber">{pending} în inbox</Badge>}
      </div>
      {caps.length > 0 && <p className="mt-auto pt-3 text-xs text-stone-400">{caps.map(([k]) => CAP_LABEL[k]).join(" · ")}</p>}
    </Link>
  );
}

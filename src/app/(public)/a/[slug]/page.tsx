import { notFound } from "next/navigation";
import { Suspense } from "react";
import { publicChat } from "@/app/actions";
import { Chat } from "@/components/chat";
import { Avatar } from "@/components/ui";
import { db } from "@/lib/store";

export const maxDuration = 120;

export default function PublicAgentPage({ params }: PageProps<"/a/[slug]">) {
  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col p-3 sm:p-6">
      <Suspense fallback={<div className="h-full animate-pulse rounded-xl bg-stone-200/60" aria-busy="true" />}>
        <PublicAgent params={params} />
      </Suspense>
      <p className="pt-2 text-center text-xs text-stone-400">
        Răspunsurile sunt generate de AI și pot conține greșeli.
      </p>
    </div>
  );
}

async function PublicAgent({ params }: { params: PageProps<"/a/[slug]">["params"] }) {
  const { slug } = await params;
  const agent = await (await db()).getAgentBySlug(slug);
  if (!agent || !agent.published || agent.config.audience !== "public") notFound();
  const c = agent.config;
  return (
    <>
      <header className="mb-3 flex items-center gap-3">
        <Avatar name={c.name} color={c.color} />
        <div className="min-w-0">
          <h1 className="truncate font-semibold text-stone-900">{c.name}</h1>
          {c.organization && <p className="truncate text-sm text-stone-500">{c.organization}</p>}
        </div>
      </header>
      <Chat
        send={publicChat.bind(null, agent.id)}
        welcome={c.welcome}
        suggestions={c.suggestions.filter((s) => s.trim())}
        storageKey={`atelier-public-${agent.id}`}
        agentName={c.name}
        className="flex-1"
      />
    </>
  );
}

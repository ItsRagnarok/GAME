import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { db } from "@/lib/store";
import { AgentEditor } from "./editor";

export default function AgentPage({ params }: PageProps<"/agenti/[id]">) {
  return (
    <>
      <Link href="/" className="mb-4 inline-block text-sm text-stone-500 hover:text-stone-800">
        ← Toți agenții
      </Link>
      <Suspense fallback={<Loading />}>
        <AgentLoader params={params} />
      </Suspense>
    </>
  );
}

async function AgentLoader({ params }: { params: PageProps<"/agenti/[id]">["params"] }) {
  const { id } = await params;
  const store = await db();
  const agent = await store.getAgent(id);
  if (!agent) notFound();
  const [notes, inbox] = await Promise.all([store.listNotes(agent.id), store.listInbox()]);
  const pending = inbox.filter((i) => i.agent_id === agent.id && i.status === "nou").length;
  return <AgentEditor agent={agent} notes={notes} pending={pending} />;
}

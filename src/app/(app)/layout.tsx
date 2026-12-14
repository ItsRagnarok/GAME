import { Suspense } from "react";
import { Nav } from "@/components/nav";
import { db, hasSupabase } from "@/lib/store";

// Agenții pot lucra până la un minut sau două (mai ales cu căutare pe internet).
export const maxDuration = 120;

async function InboxBadge() {
  const n = (await (await db()).listInbox()).filter((i) => i.status === "nou").length;
  if (!n) return null;
  return <span className="rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-stone-900">{n}</span>;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col md:flex-row">
      <aside className="border-b border-stone-200 p-4 md:sticky md:top-0 md:h-screen md:w-52 md:shrink-0 md:border-r md:border-b-0">
        <div className="mb-4 flex items-center gap-2 md:mb-6">
          <span className="grid size-8 place-items-center rounded-lg bg-stone-900 text-sm font-bold text-amber-300">A</span>
          <div className="leading-tight">
            <p className="font-semibold text-stone-900">Atelier</p>
            <p className="text-xs text-stone-500">agenți AI configurabili</p>
          </div>
        </div>
        <Nav
          badges={{
            "/inbox": (
              <Suspense fallback={null}>
                <InboxBadge />
              </Suspense>
            ),
          }}
        />
        {!hasSupabase() && (
          <p className="mt-6 hidden rounded-lg bg-amber-50 p-3 text-xs text-amber-800 md:block">
            Mod demo: datele stau doar în memorie și se resetează la repornirea serverului.
          </p>
        )}
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}

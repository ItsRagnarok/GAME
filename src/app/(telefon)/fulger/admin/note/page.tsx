import Link from "next/link";
import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { q } from "@/lib/d1";
import { exemple, situatiiExtra } from "@/lib/examen";
import { NotaButoane, ScoateExemplu } from "./butoane";

export const metadata: Metadata = { title: "Fulger · Note", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0E0E0D", viewportFit: "cover" };

type Rand = { id: number; nota: number; intrebare: string; raspuns: string; model: string | null; pro: number };
const FILTRE = [
  { k: "toate", t: "Toate" },
  { k: "slabe", t: "Doar slabe" },
  { k: "bune", t: "Doar bune" },
] as const;

async function Continut({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  await connection();
  const email = await sessionEmail(await headers());
  if (!email || !isOwnerEmail(email)) redirect("/login");
  const f = (await searchParams).f;
  const filtru = f === "slabe" ? " AND nota = -1" : f === "bune" ? " AND nota = 1" : "";
  // Doar răspunsurile cu text (omul a fost de acord), deja curățate de date personale, fără cont.
  const [randuri, ex, extra] = await Promise.all([
    q<Rand>(`SELECT rowid AS id, nota, intrebare, raspuns, model, pro FROM antrenare WHERE raspuns != ''${filtru} ORDER BY rowid DESC LIMIT 200`, [], 6000).catch(() => [] as Rand[]),
    exemple(),
    situatiiExtra(),
  ]);
  const eExemplu = new Set(ex.map((e) => e.id));
  const inExamen = new Set(extra.map((s) => s.id));

  return (
    <>
      <div className="mt-2 flex flex-wrap gap-2">
        {FILTRE.map((x) => {
          const on = (f ?? "toate") === x.k;
          return (
            <Link
              key={x.k}
              href={x.k === "toate" ? "/fulger/admin/note" : `/fulger/admin/note?f=${x.k}`}
              aria-current={on ? "page" : undefined}
              className={`min-h-10 rounded-full border px-3.5 py-2.5 text-[13px] font-medium ${on ? "border-[#F4F4F1] bg-[#F4F4F1] text-[#0E0E0D]" : "border-[#2A2A28] text-[#CFCFC8]"}`}
            >
              {x.t}
            </Link>
          );
        })}
      </div>

      {ex.length > 0 && (
        <section className="mt-5 rounded-[22px] border border-[#3A4A1C] bg-[#141413] p-4">
          <p className="font-semibold">Exemple alese ({ex.length})</p>
          <p className="mt-1 text-[13px] text-[#A3A39C]">Răspunsuri bune după care va învăța Fulger cum să sune. Încă nu intră în chat.</p>
          <div className="mt-3 grid gap-2">
            {ex.map((e) => (
              <div key={e.id} className="rounded-2xl border border-[#222220] bg-[#121211] p-3 text-[14px]">
                <p className="text-[#A3A39C]">{e.intrebare}</p>
                <p className="mt-1 whitespace-pre-wrap">{e.raspuns}</p>
                <ScoateExemplu id={e.id} />
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-5 grid gap-2.5">
        {randuri.length === 0 && <p className="p-4 text-[14px] text-[#A3A39C]">Niciun răspuns notat cu text, încă.</p>}
        {randuri.map((r) => (
          <article key={r.id} className="rounded-[18px] border border-[#222220] bg-[#141413] p-3.5">
            <p className="flex items-center gap-2 text-[12px] text-[#8C8C85]">
              <span className={`rounded-full px-2 py-0.5 font-semibold ${r.nota === 1 ? "bg-[#C6FF4A] text-[#0E0E0D]" : "bg-[#3A1A14] text-[#FF8A7A]"}`}>{r.nota === 1 ? "Bun" : "Slab"}</span>
              <span>{r.pro ? "Fulger Pro" : "Fulger"}</span>
              {r.model && <span>· {r.model}</span>}
            </p>
            <p className="mt-2 text-[14px] text-[#A3A39C]">{r.intrebare}</p>
            <p className="mt-1.5 text-[14.5px] whitespace-pre-wrap text-[#F4F4F1]">{r.raspuns}</p>
            <NotaButoane id={r.id} bun={r.nota === 1} eExemplu={eExemplu.has(r.id)} inExamen={inExamen.has(`nota-${r.id}`)} />
          </article>
        ))}
      </div>
    </>
  );
}

export default function NotePage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  return (
    <div className="fg-app fixed inset-0 overflow-y-auto bg-[#0B0B0A]">
      <main className="mx-auto min-h-dvh w-full max-w-[880px] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-16 font-sans text-[#F4F4F1]">
        <header className="flex items-center gap-1 py-1">
          <Link href="/admin" aria-label="Înapoi" className="-ml-2 grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          <h1 className="flex-1 text-[22px] font-bold tracking-tight">Note</h1>
        </header>
        <p className="mt-1 text-[13.5px] leading-snug text-[#A3A39C]">
          Răspunsurile notate de oameni care au fost de acord să ajute. Textul e curățat de date personale și nu se știe cine l-a scris.
        </p>
        <Suspense fallback={<p className="mt-6 text-[14px] text-[#A3A39C]">Se încarcă…</p>}>
          <Continut searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

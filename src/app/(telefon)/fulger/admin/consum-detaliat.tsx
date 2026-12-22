import { isOwnerEmail } from "@/lib/auth";
import { NUME_SISTEM, SISTEM, type Consum } from "@/lib/consum";
import { MODELE } from "@/lib/fulger";
import { MODEL as MODEL_ATELIER } from "@/lib/agent-runtime";
import { LLM_APEL } from "@/lib/apel";

// Pentru admin: cine, pe ce și cu ce model s-au dus banii de AI (ultimele 30 de zile).

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n > 0 && n < 0.01 ? 4 : 2, maximumFractionDigits: n > 0 && n < 0.01 ? 4 : 2 })}`;
const tok = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
const cine = (c: string) => (c === "eu" || isOwnerEmail(c) ? "Tu (admin)" : c === "necunoscut" ? "Fără detalii (mai vechi)" : c === SISTEM ? NUME_SISTEM : c);
const ora = (ms: number) =>
  new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Numele pe care îl recunoști, lângă cel tehnic. */
function nume(model: string) {
  const m = model.toLowerCase();
  const rapid = m.includes("(rapid)") ? " · rapid" : "";
  const fam = m.match(/(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d+))?/);
  if (!fam) return model;
  const ver = fam[3] && fam[3].length < 3 ? `${fam[2]}.${fam[3]}` : fam[2];
  return `${fam[1][0].toUpperCase()}${fam[1].slice(1)} ${ver}${rapid}`;
}

function Bara({ v, max }: { v: number; max: number }) {
  return (
    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#232321]">
      <i className="block h-full origin-left bg-[#C6FF4A]" style={{ transform: `scaleX(${max > 0 ? Math.min(1, v / max) : 0})` }} />
    </div>
  );
}

export function ConsumDetaliat({ d }: { d: Consum | null }) {
  const maxCine = Math.max(0, ...(d?.perCine.map((g) => g.usd) ?? []));
  const maxCe = Math.max(0, ...(d?.perCe.map((g) => g.usd) ?? []));
  const total = d?.perCine.reduce((s, g) => s + g.usd, 0) ?? 0;
  const apeluri = d?.perCine.reduce((s, g) => s + g.n, 0) ?? 0;
  return (
    <section className="mt-3 rounded-3xl border border-[#222220] bg-[#141413] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">Pe ce se duce creditul</p>
        <p className="text-[13px] text-[#8C8C85]">ultimele 30 de zile</p>
      </div>

      <div className="mt-3 rounded-2xl border border-[#222220] bg-[#0F0F0E] p-3">
        <p className="text-[13px] font-semibold text-[#A3A39C]">Ce model rulează acum</p>
        <dl className="mt-2 grid gap-1.5 text-[13px]">
          {[
            ["Chat Fulger", MODELE.fulger],
            ["Chat Fulger Pro", `${MODELE.pro} · rapid când merge`],
            ["Chogni", MODELE.fulger],
            ["Îți scrie singur, învață stilul, nucleu, paza mailului", MODELE.fundal],
            ["Apel vocal Fulger (plătit din ElevenLabs)", LLM_APEL.fulger],
            ["Apel vocal Fulger Pro (plătit din ElevenLabs)", LLM_APEL.pro],
            ["Atelier", MODEL_ATELIER],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <dt className="text-[#A3A39C]">{k}</dt>
              <dd className="font-mono text-[12px] text-[#F4F4F1]">
                {v} <span className="font-sans text-[#8C8C85]">({nume(v.split(" ")[0])})</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-[12px] text-[#8C8C85]">Dacă un model refuză o cerere, serverul o reia pe altul. Mai jos vezi modelul care a răspuns de fapt.</p>
      </div>

      {!d ? (
        <p className="mt-3 text-[14px] text-[#A3A39C]">Nu pot citi acum.</p>
      ) : apeluri === 0 ? (
        <p className="mt-3 text-[14px] text-[#A3A39C]">Niciun apel notat încă. Apar aici de la primul răspuns.</p>
      ) : (
        <>
          <p className="mt-3 text-[13px] text-[#A3A39C] tabular-nums">
            {usd(total)} în {apeluri.toLocaleString("ro-RO")} apeluri
          </p>

          <h3 className="mt-4 text-[13px] font-semibold tracking-wide text-[#8C8C85] uppercase">Cine</h3>
          <div className="mt-2 flex flex-col gap-2">
            {d.perCine.map((g) => {
              const det = d.perCineCe.filter((x) => x.cheie === g.cheie);
              return (
                <details key={g.cheie} className="group rounded-2xl border border-[#222220] bg-[#0F0F0E] p-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-[14px] font-medium">{cine(g.cheie)}</span>
                    <span className="shrink-0 text-right text-[14px] font-semibold tabular-nums">
                      {usd(g.usd)}
                      <span className="ml-2 text-[12px] font-normal text-[#8C8C85]">azi {usd(g.azi)}</span>
                    </span>
                  </summary>
                  <Bara v={g.usd} max={maxCine} />
                  <p className="mt-1.5 text-[12px] text-[#8C8C85] tabular-nums">
                    {g.n} apeluri · {tok(g.tin)} tokeni intrare · {tok(g.tout)} ieșire
                  </p>
                  <ul className="mt-2 hidden flex-col gap-1 border-t border-[#222220] pt-2 group-open:flex">
                    {det.map((x) => (
                      <li key={x.ce} className="flex justify-between gap-3 text-[13px] tabular-nums">
                        <span className="text-[#A3A39C]">
                          {x.ce} <span className="text-[#6E6E68]">· {x.n}×</span>
                        </span>
                        <span>{usd(x.usd)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </div>

          <h3 className="mt-4 text-[13px] font-semibold tracking-wide text-[#8C8C85] uppercase">Pe ce</h3>
          <div className="mt-2 flex flex-col gap-2.5">
            {d.perCe.map((g) => (
              <div key={g.cheie}>
                <div className="flex justify-between gap-3 text-[14px] tabular-nums">
                  <span>
                    {g.cheie} <span className="text-[12px] text-[#8C8C85]">· {g.n}×</span>
                  </span>
                  <span className="font-semibold">{usd(g.usd)}</span>
                </div>
                <Bara v={g.usd} max={maxCe} />
              </div>
            ))}
          </div>

          <h3 className="mt-4 text-[13px] font-semibold tracking-wide text-[#8C8C85] uppercase">Ce model a răspuns</h3>
          <div className="mt-2 flex flex-col gap-1.5">
            {d.perModel.map((g) => (
              <div key={g.cheie} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px] tabular-nums">
                <span>
                  <span className="font-mono text-[12px]">{g.cheie}</span> <span className="text-[#8C8C85]">({nume(g.cheie)})</span>
                </span>
                <span>
                  <span className="text-[#8C8C85]">
                    {g.n}× · {tok(g.tin)} / {tok(g.tout)} ·{" "}
                  </span>
                  <span className="font-semibold">{usd(g.usd)}</span>
                </span>
              </div>
            ))}
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer list-none text-[13px] font-semibold tracking-wide text-[#8C8C85] uppercase">Ultimele apeluri</summary>
            <ul className="mt-2 flex flex-col divide-y divide-[#222220]">
              {d.ultimele.map((a, i) => (
                <li key={i} className="py-2 text-[13px] tabular-nums">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">
                      {cine(a.cine)} <span className="text-[#8C8C85]">· {a.ce}</span>
                    </span>
                    <span className="shrink-0 font-semibold">{usd(a.usd)}</span>
                  </div>
                  <p className="text-[12px] text-[#8C8C85]">
                    {ora(a.ts)} · {nume(a.model)} · {tok(a.tin)} intrare / {tok(a.tout)} ieșire
                  </p>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}

/** Pe cardul fiecărui cont: cât a consumat, pe ce și cu ce model (ultimele 30 de zile). */
export function ConsumCont({ d, cont }: { d: Consum | null; cont: string }) {
  const g = d?.perCine.find((x) => x.cheie === cont);
  if (!d) return null;
  if (!g)
    return (
      <div className="mt-3 border-t border-[#222220] pt-3 text-[13px] text-[#8C8C85]">
        Consum AI: nimic în ultimele 30 de zile.
      </div>
    );
  const ce = d.perCineCe.filter((x) => x.cheie === cont);
  const mod = d.perCineModel.filter((x) => x.cheie === cont);
  const chat = ce.filter((x) => x.ce.startsWith("Chat"));
  const nChat = chat.reduce((s, x) => s + x.n, 0);
  const uChat = chat.reduce((s, x) => s + x.usd, 0);
  return (
    <div className="mt-3 border-t border-[#222220] pt-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] text-[#8C8C85]">Consum AI · 30 de zile</p>
        <p className="text-[16px] font-semibold tabular-nums">{usd(g.usd)}</p>
      </div>
      <p className="mt-0.5 text-[13px] text-[#A3A39C] tabular-nums">
        Azi {usd(g.azi)} · {g.n} apeluri{nChat ? ` · un mesaj în chat ≈ ${usd(uChat / nChat)}` : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ce.map((x) => (
          <span key={x.ce} className="rounded-full bg-[#1C1C1A] px-2.5 py-1 text-[12px] tabular-nums">
            {x.ce} <span className="text-[#8C8C85]">{x.n}×</span> {usd(x.usd)}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-[#8C8C85]">
        Modele:{" "}
        {mod.map((x, i) => (
          <span key={x.ce}>
            {i > 0 && ", "}
            <span className="text-[#C9C9C2]">{nume(x.ce)}</span> {usd(x.usd)}
          </span>
        ))}
      </p>
    </div>
  );
}

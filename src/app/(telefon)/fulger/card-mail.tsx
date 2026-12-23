"use client";

// Cardul cu mailul scris de Fulger: Trimite, Modifică, Renunță. Pleacă doar când apasă omul, și îl mai poate opri 5 secunde.
// Ce arată cardul hotărăște lib/mail-stare.ts (la fel în aplicație); dacă a plecat sau nu știe serverul (lib/trimite-mail.ts).

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { adreseleDin, candA, MAX_CATRE, type BlocMail } from "@/lib/mail-bloc";
import { faceMailuri, vedeMail, type Piedica } from "@/lib/mail-stare";
import { vibreaza } from "@/lib/vibratii";
import { LaGoogle } from "./la-google";
import { limbaCookie } from "./limba";

const NESPUSE = "fulger-v1-mail";
export const mailuri = faceMailuri((cale, init) => fetch(cale, { cache: "no-store", ...init }), {
  citeste: () => localStorage.getItem(NESPUSE),
  scrie: (v) => (v === null ? localStorage.removeItem(NESPUSE) : localStorage.setItem(NESPUSE, v)),
});

const LIME = "min-h-11 shrink-0 rounded-full bg-[color:var(--fg-acc)] px-5 text-center text-[15px] font-bold text-[#0E0E0D] transition active:scale-[0.97] disabled:opacity-50 max-[360px]:px-4";
const CONTUR = "min-h-11 shrink-0 rounded-full border border-[#2A2A28] px-4 text-[15px] font-semibold transition active:scale-[0.97] disabled:opacity-50 max-[360px]:px-3";
const CAMP = "w-full min-w-0 rounded-[10px] bg-[#1E1E1D] px-2.5 py-2 text-[16px] leading-[21px] font-medium text-[#F4F4F1] outline-none focus-visible:shadow-[0_0_0_2px_var(--fg-acc)]";

const Rand = ({ nume, htmlFor, children }: { nume: string; htmlFor?: string; children: ReactNode }) => (
  <div className={`grid grid-cols-[58px_minmax(0,1fr)] gap-2 ${htmlFor ? "items-center" : ""}`}>
    <label htmlFor={htmlFor} className="text-[#A3A39C]">
      {nume}
    </label>
    {children}
  </div>
);

/** Textul mailului când îl schimbă: crește cu ce scrie, fără bară de derulare în card. */
function Scris({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  const el = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const t = el.current;
    if (!t) return;
    // Cât o măsurăm, pagina e o clipă mai scurtă și browserul ar muta chatul: îl punem la loc.
    let sul = t.parentElement;
    while (sul && !/auto|scroll/.test(getComputedStyle(sul).overflowY)) sul = sul.parentElement;
    const sus = sul?.scrollTop ?? 0;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
    if (sul) sul.scrollTop = sus;
  }, [value]);
  return <textarea ref={el} value={value} onChange={(e) => onChange(e.target.value)} maxLength={20_000} aria-label="Textul mailului" className="block min-h-[160px] w-full resize-none overflow-hidden bg-[#1E1E1D] px-4 py-3.5 text-[16px] leading-[23px] text-[#F4F4F1] outline-none" />;
}

type Schimbare = { de: string; catre: string; subiect: string; text: string };

export function CardMail({ bloc, conv, onConexiuni }: { bloc: BlocMail; conv: string; onConexiuni: () => void }) {
  const v = useSyncExternalStore(mailuri.abonare, () => mailuri.vazut(conv), () => mailuri.vazut(conv));
  const [scriu, setScriu] = useState<Schimbare | null>(null);
  const [gresit, setGresit] = useState("");
  /** A apăsat Oprește și așteaptă să afle dacă l-a mai prins. */
  const [opresc, setOpresc] = useState(false);
  const [intreb, setIntreb] = useState(false);
  const catreId = useId();
  const subiectId = useId();
  const deId = useId();
  const catreEl = useRef<HTMLInputElement>(null);

  const faraAdrese = !v.adrese;
  // Întrebăm serverul de cum începe să-l scrie: până termină, știm deja de pe ce adresă poate pleca.
  useEffect(() => {
    if (faraAdrese) void mailuri.citeste(conv);
  }, [conv, faraAdrese]);

  const { m, fata, piedica, gmail, eroare, refuzati, at } = vedeMail(bloc, v);
  const [fataDinainte, setFataDinainte] = useState(fata);
  if (fata !== fataDinainte) {
    setFataDinainte(fata);
    setOpresc(false);
    // Între timp a plecat (de pe alt telefon): nu mai e nimic de schimbat.
    if (fata === "pleaca" || fata === "trimite" || fata === "trimis") setScriu(null);
  }
  const trimis = useRef(false);
  useEffect(() => {
    if (fata === "trimis" && trimis.current) void vibreaza("succes");
    trimis.current = fata === "pleaca" || fata === "trimite";
  }, [fata]);

  const modifica = (mesaj = "") => {
    setScriu({ de: m.de, catre: m.catre, subiect: m.subiect, text: m.text });
    setGresit(mesaj);
    if (mesaj) setTimeout(() => catreEl.current?.focus(), 0);
  };
  const adresaGresita = (catre: string) => (adreseleDin(catre).length ? "" : !catre.trim() ? "Scrie adresa la care îl trimit." : catre.split(/[,;]/).length > MAX_CATRE ? "Pot să-l trimit la cel mult 5 adrese odată." : "Verifică adresa la care îl trimiți.");
  const gataScris = () => {
    if (!scriu) return;
    const rau = adresaGresita(scriu.catre) || (scriu.text.trim() ? "" : "Mailul e gol.");
    if (rau) return setGresit(rau);
    const nou = { ...m, de: scriu.de, catre: scriu.catre.trim(), subiect: scriu.subiect.trim(), text: scriu.text.trim() };
    setScriu(null);
    setGresit("");
    if (nou.de === m.de && nou.catre === m.catre && nou.subiect === m.subiect && nou.text === m.text) return;
    mailuri.tine(conv, { ...nou, schimbat: m.schimbat || nou.catre !== bloc.catre || nou.subiect !== bloc.subiect || nou.text !== bloc.text }, "ciorna");
  };
  const trimite = (iar = false) => {
    const rau = adresaGresita(m.catre);
    if (rau) return modifica(rau);
    void vibreaza("trimite");
    void mailuri.trimite(conv, m, iar);
  };

  const spune = (text: ReactNode, rosu = false) => <p className={`px-4 pt-3 text-[14px] leading-[19px] ${rosu ? "text-[#FF9C8F]" : "text-[#CFCFC8]"}`}>{text}</p>;
  const stare = (text: string, bifa = false, cand = "") => (
    <p role="status" className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-[15px] leading-5 text-[#CFCFC8]">
      {bifa && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-[color:var(--fg-acc)]">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      )}
      <span>{text}</span>
      {cand && (
        <span translate="no" className="text-[13.5px] text-[#A3A39C]">
          {cand}
        </span>
      )}
    </p>
  );
  const butonModifica = (
    <button type="button" onClick={() => modifica()} className={CONTUR}>
      Modifică
    </button>
  );
  /** De ce nu poate pleca de pe adresa asta, și butonul care rezolvă. */
  const deCe = (p: Piedica) =>
    spune(
      p === "voie"
        ? "Ca să-l trimit de pe adresa asta, Google trebuie să-mi dea voie. O singură dată."
        : p === "oprit"
          ? "Ai oprit trimisul de pe adresa asta. Îl pornești din Conexiuni."
          : p === "expirat"
            ? "Nu mai am acces la adresa asta. O legi din nou din Conexiuni."
            : "Ca să-l trimit, leagă-ți adresa de mail din Conexiuni.",
    );
  const rezolva = (p: Piedica) =>
    p === "voie" ? (
      <LaGoogle fel="trimite" email={m.de} chat className={`${LIME} grid place-items-center`}>
        Dă-mi voie să trimit
      </LaGoogle>
    ) : (
      <button type="button" onClick={onConexiuni} className={LIME}>
        Conexiuni
      </button>
    );
  const JOS = "flex items-center gap-2 px-3.5 pt-3 pb-3.5 max-[360px]:gap-1.5 max-[360px]:px-3";

  const nume = bloc.nume && m.catre === bloc.catre ? bloc.nume : "";
  return (
    <div className="fg-mail w-full max-w-[560px] self-stretch overflow-hidden rounded-[20px] border border-[#2A2A28] bg-[#161615]">
      <div className={`grid border-b border-[#222220] px-4 pt-3.5 pb-3 text-[13.5px] leading-[19px] ${scriu ? "gap-2" : "gap-1"}`}>
        {scriu ? (
          <>
            <Rand nume="Către" htmlFor={catreId}>
              <input ref={catreEl} id={catreId} value={scriu.catre} onChange={(e) => (setScriu({ ...scriu, catre: e.target.value }), setGresit(""))} type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" placeholder="nume@firma.ro" className={CAMP} />
            </Rand>
            <Rand nume="De pe" htmlFor={v.adrese && v.adrese.length > 1 ? deId : undefined}>
              {v.adrese && v.adrese.length > 1 ? (
                <select id={deId} value={scriu.de} onChange={(e) => setScriu({ ...scriu, de: e.target.value })} translate="no" className={CAMP}>
                  {v.adrese.map((a) => (
                    <option key={a.email} value={a.email}>
                      {a.email}
                    </option>
                  ))}
                </select>
              ) : (
                <b translate="no" className="font-medium [overflow-wrap:anywhere]">
                  {scriu.de}
                </b>
              )}
            </Rand>
            <Rand nume="Subiect" htmlFor={subiectId}>
              <input id={subiectId} value={scriu.subiect} onChange={(e) => setScriu({ ...scriu, subiect: e.target.value })} maxLength={300} autoComplete="off" className={CAMP} />
            </Rand>
          </>
        ) : (
          <>
            <Rand nume="Către">
              {m.catre || nume || !bloc.gata ? (
                <b translate="no" className="font-medium [overflow-wrap:anywhere]">
                  {[nume, m.catre].filter(Boolean).join(", ")}
                </b>
              ) : (
                <span className="text-[#A3A39C]">Încă fără adresă</span>
              )}
            </Rand>
            {m.de && (
              <Rand nume="De pe">
                <b translate="no" className="font-medium [overflow-wrap:anywhere]">
                  {m.de}
                </b>
              </Rand>
            )}
            <Rand nume="Subiect">
              {m.subiect || !bloc.gata ? (
                <b translate="no" className="font-medium [overflow-wrap:anywhere]">
                  {m.subiect}
                </b>
              ) : (
                <span className="text-[#A3A39C]">Fără subiect</span>
              )}
            </Rand>
          </>
        )}
      </div>
      {scriu ? (
        <Scris value={scriu.text} onChange={(text) => (setScriu({ ...scriu, text }), setGresit(""))} />
      ) : (
        <div translate="no" className="px-4 pt-3.5 pb-1 text-[15.5px] leading-[23px] break-words whitespace-pre-wrap">
          {m.text}
        </div>
      )}
      {fata === "pleaca" && !scriu && (
        <div className="mt-2.5 h-[3px] bg-[#222220]">
          <i className="fg-mail-bara block h-full origin-left bg-[color:var(--fg-acc)]" />
        </div>
      )}
      {!bloc.gata ? (
        <div className="h-3" />
      ) : scriu ? (
        <>
          {gresit && spune(gresit, true)}
          <div className={JOS}>
            <button type="button" onClick={gataScris} className={`${LIME} min-w-[104px]`}>
              Gata
            </button>
            <button type="button" onClick={() => (setScriu(null), setGresit(""))} className="min-h-11 px-2 text-[14px] text-[#A3A39C]">
              Lasă cum era
            </button>
          </div>
        </>
      ) : fata === "incarca" ? (
        <div className={JOS} aria-hidden>
          <span className="h-11 w-[104px] animate-pulse rounded-full bg-[#1E1E1D]" />
          <span className="h-11 w-[104px] animate-pulse rounded-full bg-[#1E1E1D]" />
        </div>
      ) : fata === "nustiu" ? (
        <div className={JOS}>
          {stare("Nu pot verifica acum mailul ăsta.")}
          <button
            type="button"
            disabled={intreb}
            onClick={() => {
              setIntreb(true);
              void mailuri.citeste(conv).finally(() => setIntreb(false));
            }}
            className={CONTUR}
          >
            Mai încearcă
          </button>
        </div>
      ) : fata === "gata" ? (
        <>
          {eroare && spune(eroare, true)}
          <div className={JOS}>
            <button type="button" onClick={() => trimite()} className={`${LIME} min-w-[104px] max-[360px]:min-w-0`}>
              Trimite
            </button>
            {butonModifica}
            <button type="button" onClick={() => mailuri.tine(conv, m, "renuntat")} className="ml-auto min-h-11 shrink-0 px-1 text-[14px] text-[#A3A39C]">
              Renunță
            </button>
          </div>
        </>
      ) : fata === "voie" || fata === "oprit" || fata === "expirat" || fata === "fara" ? (
        <>
          {deCe(fata)}
          <div className={JOS}>
            {rezolva(fata)}
            {butonModifica}
          </div>
        </>
      ) : fata === "pleaca" || fata === "trimite" ? (
        <div className={JOS}>
          {stare("Se trimite…")}
          {fata === "pleaca" && (
            <button
              type="button"
              disabled={opresc}
              onClick={() => {
                setOpresc(true);
                void mailuri.opreste(conv, m).finally(() => setOpresc(false));
              }}
              className={CONTUR}
            >
              Oprește
            </button>
          )}
        </div>
      ) : fata === "trimis" ? (
        <>
          <div className={JOS}>{stare("Trimis", true, at ? candA(at, limbaCookie() === "en") : "")}</div>
          {refuzati && (
            <p className="-mt-1.5 px-4 pb-3.5 text-[14px] leading-[19px] text-[#FF9C8F]">
              <span>N-a ajuns la</span> <span translate="no">{refuzati}</span>
            </p>
          )}
        </>
      ) : fata === "renuntat" ? (
        <div className={JOS}>
          {stare("Nu l-am trimis.")}
          <button type="button" onClick={() => mailuri.tine(conv, m, "ciorna")} className={CONTUR}>
            Adu-l înapoi
          </button>
        </div>
      ) : (
        <>
          <p role="status" className="px-4 pt-3 text-[14px] leading-[19px] text-[#CFCFC8]">
            {gmail
              ? "Nu știu sigur dacă a plecat: serverul de mail nu mi-a confirmat. Uită-te în „Trimise” înainte să-l trimiți din nou."
              : "Nu știu sigur dacă a plecat: serverul de mail nu mi-a confirmat. Poate a ajuns deja: întreabă-l pe cel căruia i-ai scris, înainte să-l trimiți din nou."}
          </p>
          {piedica
            ? deCe(piedica)
            : eroare &&
              spune(
                <>
                  <span>Ultima încercare:</span> <span>{eroare}</span>
                </>,
                true,
              )}
          <div className={JOS}>
            {piedica ? (
              rezolva(piedica)
            ) : (
              <button type="button" onClick={() => trimite(true)} className={CONTUR}>
                Trimite din nou
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

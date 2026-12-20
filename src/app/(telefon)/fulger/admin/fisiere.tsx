"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  alegeDinPoze,
  dinPagina,
  galerie,
  pozeOriginale,
  salveazaPeTelefon,
  type DeUrcat,
} from "@/lib/galerie";

// Fila „Fișiere” din admin: un drive doar pentru tine. Urci orice (documente, poze, video), le pui în dosare,
// le deschizi, le descarci sau le ștergi. Totul stă în baza noastră de date, tăiat în bucăți.

type Fisier = {
  id: string;
  nume: string;
  cale: string;
  tip: string;
  marime: number;
  dosar: string;
  creat: number;
};
type Urcare = {
  cheie: string;
  nume: string;
  procent: number;
  eroare?: string;
  opreste: AbortController;
};

const API = "/api/fulger/fisiere";
const leg = (f: Pick<Fisier, "id">, descarca = false) =>
  `${API}?id=${encodeURIComponent(f.id)}${descarca ? "&d=1" : ""}`;
/** Poze mici în listă doar pentru pozele ușoare, ca lista să se încarce repede. */
const mic = (f: Fisier) =>
  f.tip.startsWith("image/") && f.marime < 5_000_000 ? leg(f) : "";
const TZ = "Europe/Bucharest";
const card = "rounded-[18px] border border-[#222220] bg-[#141413]";
const inp =
  "w-full rounded-xl border border-[#2A2A28] bg-[#0E0E0D] px-3.5 py-2.5 text-[16px] text-[#F4F4F1] outline-none placeholder:text-[#6E6E68] focus:border-[#C6FF4A]/60";
const chip = (on: boolean) =>
  `min-h-9 shrink-0 rounded-full border px-3.5 text-[13.5px] font-medium ${on ? "border-[#C6FF4A] bg-[#C6FF4A] text-[#0E0E0D]" : "border-[#2A2A28] text-[#CFCFC8] hover:border-[#3A3A38]"}`;

const marime = (b: number) =>
  b >= 1024 ** 3
    ? `${(b / 1024 ** 3).toFixed(2)} GB`
    : b >= 1_048_576
      ? `${(b / 1_048_576).toFixed(1)} MB`
      : `${Math.max(1, Math.round(b / 1024))} KB`;
const cand = (ms: number) => {
  const d = new Date(ms);
  const azi =
    new Date().toLocaleDateString("sv-SE", { timeZone: TZ }) ===
    d.toLocaleDateString("sv-SE", { timeZone: TZ });
  return azi
    ? `azi, ${d.toLocaleTimeString("ro-RO", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })}`
    : d.toLocaleDateString("ro-RO", {
        timeZone: TZ,
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

async function cere<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(45_000),
    ...init,
  }).catch(() => {
    throw new Error("Nu s-a putut încărca. Mai încearcă o dată.");
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d)
    throw new Error(
      d?.error || "Serverul n-a răspuns cum trebuie. Mai încearcă o dată.",
    );
  return d as T;
}

type Fel =
  | "poza"
  | "video"
  | "audio"
  | "pdf"
  | "text"
  | "tabel"
  | "arhiva"
  | "altul";
function fel(f: Pick<Fisier, "tip" | "nume">): Fel {
  const t = f.tip,
    n = f.nume.toLowerCase();
  if (t.startsWith("image/")) return "poza";
  if (t.startsWith("video/")) return "video";
  if (t.startsWith("audio/")) return "audio";
  if (t === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (/\.(xlsx?|csv|ods|numbers)$/.test(n)) return "tabel";
  if (/\.(zip|rar|7z|tar|gz)$/.test(n)) return "arhiva";
  if (
    t.startsWith("text/") ||
    /\.(docx?|odt|rtf|txt|md|pages|pptx?|key)$/.test(n)
  )
    return "text";
  return "altul";
}
const ICON: Record<Fel, string> = {
  poza: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5a1.5 1.5 0 1 0 0-.01",
  video: "M4 6h11v12H4zM15 10l5-3v10l-5-3",
  audio:
    "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  pdf: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4",
  text: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 15h7M9 18h5",
  tabel: "M4 5h16v14H4zM4 10h16M4 15h16M10 5v14",
  arhiva: "M5 4h14v16H5zM12 4v2M12 8v2M12 12v2M10.5 15h3v3h-3z",
  altul: "M6 3h9l4 4v14H6zM14 3v5h5",
};
const Icon = ({
  d,
  s = 22,
  c = "currentColor",
}: {
  d: string;
  s?: number;
  c?: string;
}) => (
  <svg
    width={s}
    height={s}
    viewBox="0 0 24 24"
    fill="none"
    stroke={c}
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const UP = "M12 16V4M7 9l5-5 5 5M5 20h14";
const DOSAR = "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 16v-5M9.5 13.5 12 11l2.5 2.5";

/** Fișierele de sistem din dosare (Mac, Windows) nu se urcă. */
const ASCUNS = /^(\.DS_Store|Thumbs\.db|desktop\.ini)$|^\._/i;
/** Un fișier dintr-un dosar urcat, cu calea lui („Acte/2024/factura.pdf”). */
type DinDosar = { file: File; cale: string };
/** Dosarul în care intră: dosarul de acum, apoi dosarele din cale, legate cu „›” (dosarele de aici n-au subdosare). */
const dosarPentru = (aici: string, cale: string) =>
  [aici, ...cale.split("/").slice(0, -1)]
    .map((x) => x.trim())
    .filter(Boolean)
    .join(" › ");

/** Ce ai tras peste filă: citește și dosarele, cu tot ce e în ele. null = n-a fost niciun dosar. */
async function dinTras(items: DataTransferItemList): Promise<DinDosar[] | null> {
  const intrari = Array.from(items)
    .map((i) => (i.kind === "file" ? i.webkitGetAsEntry?.() : null))
    .filter((x): x is FileSystemEntry => !!x);
  if (!intrari.some((e) => e.isDirectory)) return null;
  const out: DinDosar[] = [];
  const umbla = async (e: FileSystemEntry, cale: string): Promise<void> => {
    if (e.isFile) {
      const file = await new Promise<File>((da, nu) => (e as FileSystemFileEntry).file(da, nu));
      if (!ASCUNS.test(file.name)) out.push({ file, cale: cale + file.name });
      return;
    }
    const cititor = (e as FileSystemDirectoryEntry).createReader();
    // readEntries dă câte o bucată; citim până vine goală.
    for (;;) {
      const parte = await new Promise<FileSystemEntry[]>((da, nu) => cititor.readEntries(da, nu));
      if (!parte.length) break;
      for (const x of parte) await umbla(x, `${cale}${e.name}/`);
    }
  };
  for (const e of intrari) await umbla(e, "");
  return out;
}
const DOWN = "M12 4v12M7 11l5 5 5-5M5 20h14";

export function Fisiere() {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [vazut, setVazut] = useState(false);
  const [lista, setLista] = useState<Fisier[] | null>(null);
  const listaRef = useRef<Fisier[] | null>(null);
  useEffect(() => {
    listaRef.current = lista;
  }, [lista]);
  const [eroare, setEroare] = useState("");
  const [dosar, setDosar] = useState<string>(""); // "" = toate
  const [dosareNoi, setDosareNoi] = useState<string[]>([]);
  const [cauta, setCauta] = useState("");
  const [urcari, setUrcari] = useState<Urcare[]>([]);
  const [deschis, setDeschis] = useState<string | null>(null);
  const [sterg, setSterg] = useState<string | null>(null);
  const [nou, setNou] = useState<string | null>(null);
  const [trag, setTrag] = useState(false);
  const [nota, setNota] = useState("");
  const [alese, setAlese] = useState<Set<string> | null>(null); // null = nu alegi acum
  const [stergAlese, setStergAlese] = useState(false);
  const [stergDosar, setStergDosar] = useState(false);
  const [aleg, setAleg] = useState(false); // pe iPhone: Poze (original) sau alte fișiere
  const inputDosar = useRef<HTMLInputElement>(null);
  // Dosare întregi: doar pe calculator (pe telefon browserul nu le dă).
  const [poateDosar, setPoateDosar] = useState(false);
  useEffect(() => {
    setPoateDosar(
      "webkitdirectory" in HTMLInputElement.prototype &&
        matchMedia("(pointer: fine)").matches,
    );
  }, []);
  const [loc, setLoc] = useState<{ ocupat: number; limita: number } | null>(
    null,
  );

  // Se încarcă doar când ajungi la filă.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const o = new IntersectionObserver(
      (e) => e.some((x) => x.isIntersecting) && setVazut(true),
    );
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const incarca = useCallback(async () => {
    setEroare("");
    try {
      const d = await cere<{
        fisiere: Fisier[];
        ocupat: number;
        limita: number;
      }>(API, { signal: AbortSignal.timeout(90_000) });
      setLista(d.fisiere);
      setLoc({ ocupat: d.ocupat, limita: d.limita });
    } catch (e) {
      setEroare((e as Error).message);
      setLista([]);
    }
  }, []);
  useEffect(() => {
    if (vazut) void incarca();
  }, [vazut, incarca]);

  const dosare = useMemo(() => {
    const s = new Set<string>(dosareNoi);
    for (const f of lista ?? []) if (f.dosar) s.add(f.dosar);
    return [...s].sort((a, b) => a.localeCompare(b, "ro"));
  }, [lista, dosareNoi]);

  const vizibile = useMemo(() => {
    const c = cauta.trim().toLowerCase();
    return (lista ?? []).filter(
      (f) =>
        (!dosar || f.dosar === dosar) &&
        (!c || f.nume.toLowerCase().includes(c)),
    );
  }, [lista, dosar, cauta]);
  const total = useMemo(
    () => (lista ?? []).reduce((a, f) => a + f.marime, 0),
    [lista],
  );

  const urca = async (
    files: FileList | File[] | DeUrcat[] | DinDosar[],
    dinDosar = false,
  ) => {
    setNota("");
    const aici = dosar;
    let gresite = 0;
    let sarite = 0;
    // Ce e deja urcat (nume, mărime, dosar) se sare singur: a doua încercare nu face dubluri.
    const urcate = new Set(
      (listaRef.current ?? []).map((f) => `${f.dosar}\u0000${f.nume}\u0000${f.marime}`),
    );
    for (const x of Array.from(
      files as ArrayLike<File | DeUrcat | DinDosar>,
    )) {
      const dinD = "cale" in x && "file" in x ? x : null;
      const file: DeUrcat = dinD
        ? dinPagina(dinD.file)
        : x instanceof File
          ? dinPagina(x)
          : (x as DeUrcat);
      const unde = dinD ? dosarPentru(aici, dinD.cale) : aici;
      const semn = `${unde}\u0000${file.name.trim().slice(0, 200)}\u0000${file.size}`;
      if (urcate.has(semn)) {
        sarite++;
        file.gata?.();
        continue;
      }
      const cheie = `${file.name}-${file.size}-${Math.random()}`;
      const opreste = new AbortController();
      setUrcari((u) => [...u, { cheie, nume: file.name, procent: 0, opreste }]);
      let id = "";
      const pas = (procent: number) =>
        setUrcari((u) =>
          u.map((x) => (x.cheie === cheie ? { ...x, procent } : x)),
        );
      try {
        const start = await cere<{
          id: string;
          bucata: number;
          bucati: number;
          exista?: Fisier;
        }>(API, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            nou: {
              nume: file.name,
              dosar: unde,
              tip: file.type,
              marime: file.size,
            },
          }),
          signal: opreste.signal,
        });
        if (start.exista) {
          // Serverul îl avea deja (urcat din altă parte sau lista nu era la zi).
          sarite++;
          urcate.add(semn);
          setUrcari((u) => u.filter((x) => x.cheie !== cheie));
          continue;
        }
        id = start.id;
        // Câte trei bucăți deodată; fiecare bucată se mai încearcă de două ori dacă pică.
        let urm = 0;
        let gata = 0;
        const una = async (nr: number) => {
          for (let i = 0; ; i++) {
            try {
              await cere(`${API}?id=${encodeURIComponent(id)}&nr=${nr}`, {
                method: "PUT",
                headers: { "content-type": "application/octet-stream" },
                body: (await file.bucata(
                  nr * start.bucata,
                  Math.min(file.size, (nr + 1) * start.bucata),
                )) as BodyInit,
                signal:
                  typeof AbortSignal.any === "function"
                    ? AbortSignal.any([
                        opreste.signal,
                        AbortSignal.timeout(60_000),
                      ])
                    : opreste.signal,
              });
              return;
            } catch (e) {
              if (opreste.signal.aborted || i >= 2) throw e;
              await new Promise((r) => setTimeout(r, 800 * (i + 1)));
            }
          }
        };
        await Promise.all(
          Array.from({ length: Math.min(3, start.bucati) }, async () => {
            while (urm < start.bucati) {
              await una(urm++);
              pas((++gata / start.bucati) * 100);
            }
          }),
        );
        const { fisier } = await cere<{ fisier: Fisier }>(API, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ gata: { id } }),
        });
        setLista((l) => [fisier, ...(l ?? [])]);
        urcate.add(semn);
        setUrcari((u) => u.filter((x) => x.cheie !== cheie));
      } catch (e) {
        if (id)
          void fetch(`${API}?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
          }).catch(() => {});
        gresite++;
        const m = opreste.signal.aborted
          ? "Oprit."
          : (e as Error)?.message || "Nu s-a putut urca.";
        setUrcari((u) =>
          u.map((x) => (x.cheie === cheie ? { ...x, eroare: m } : x)),
        );
      } finally {
        file.gata?.();
      }
    }
    void incarca(); // ca să se vadă și locul rămas
    if (sarite && !dinDosar)
      setNota(
        sarite === 1
          ? "Un fișier era deja urcat, așa că l-am sărit."
          : `${sarite} fișiere erau deja urcate, așa că le-am sărit.`,
      );
    return { gresite, sarite };
  };

  /** Un dosar întreg (din buton sau tras): fiecare fișier intră în dosarul lui, cu subdosarele legate prin „›”. */
  const urcaDosar = async (lista: DinDosar[]) => {
    const bune = lista.filter((x) => !ASCUNS.test(x.file.name));
    if (!bune.length) return setNota("Dosarul e gol.");
    const nume = [...new Set(bune.map((x) => x.cale.split("/")[0]))];
    const { gresite, sarite } = await urca(bune, true);
    const ce = nume.length === 1 ? `dosarul „${nume[0]}”` : `${nume.length} dosare`;
    const bucati = (n: number) => (n === 1 ? "un fișier" : `${n} fișiere`);
    const noi = bune.length - gresite - sarite;
    const sarit = sarite
      ? ` ${sarite === 1 ? "Unul era deja urcat și l-am sărit." : `${sarite} erau deja urcate și le-am sărit.`}`
      : "";
    setNota(
      gresite
        ? `Am urcat ${ce}, dar ${bucati(gresite)} n-au mers. Le vezi mai sus; dacă încerci din nou, urc doar ce lipsește.${sarit}`
        : `Am urcat ${ce}: ${noi ? `${bucati(noi)} noi` : "nimic nou"}.${sarit}`,
    );
  };

  const sterge = async (f: Fisier) => {
    setSterg(null);
    setLista((l) => l?.filter((x) => x.id !== f.id) ?? l);
    try {
      await cere(`${API}?id=${encodeURIComponent(f.id)}`, { method: "DELETE" });
      setNota(`Am șters „${f.nume}”.`);
    } catch (e) {
      setNota((e as Error).message);
      void incarca();
    }
  };

  const schimba = async (f: Fisier, ce: { dosar?: string; nume?: string }) => {
    const nouF = { ...f, ...ce };
    setLista((l) => l?.map((x) => (x.id === f.id ? nouF : x)) ?? l);
    try {
      await cere(API, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: f.id, dosar: nouF.dosar, nume: ce.nume }),
      });
    } catch (e) {
      setNota((e as Error).message);
      void incarca();
    }
  };

  const comuta = (id: string) =>
    setAlese((a) => {
      const n = new Set(a ?? []);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toateAlese =
    !!alese && vizibile.length > 0 && vizibile.every((f) => alese.has(f.id));
  const inDosar = (lista ?? []).filter((f) => dosar && f.dosar === dosar);

  const stergeMulte = async (ids: string[], mesaj: string) => {
    if (!ids.length) return;
    setLista((l) => l?.filter((x) => !ids.includes(x.id)) ?? l);
    try {
      await cere(API, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids }),
        signal: AbortSignal.timeout(120_000),
      });
      setNota(mesaj);
    } catch (e) {
      setNota((e as Error).message);
    }
    void incarca();
  };

  const mutaMulte = async (ids: string[], d: string, mesaj: string) => {
    if (!ids.length) return;
    setLista(
      (l) => l?.map((x) => (ids.includes(x.id) ? { ...x, dosar: d } : x)) ?? l,
    );
    try {
      await cere(API, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids, dosar: d }),
      });
      setNota(mesaj);
    } catch (e) {
      setNota((e as Error).message);
      void incarca();
    }
  };

  /** În aplicație: pozele și video-urile intră direct în galerie, restul în Descărcări
   *  (pe iPhone se deschide foaia de partajare). Pe site, descărcare obișnuită. */
  const peTelefon = async (f: Fisier) => {
    setNota(`Se salvează „${f.nume}”…`);
    try {
      const unde = await salveazaPeTelefon(leg(f, true), f.nume, f.tip, (p) =>
        setNota(`Se salvează „${f.nume}”… ${Math.round(p * 100)}%`),
      );
      setNota(
        unde === "galerie"
          ? `Am pus „${f.nume}” în galerie.`
          : unde === "descarcari"
            ? `Am pus „${f.nume}” în Descărcări, la Fulger.`
            : unde === "partajat"
              ? `Gata, „${f.nume}” e salvat.`
              : "",
      );
      return true;
    } catch (e) {
      setNota((e as Error).message || "Nu am putut salva pe telefon.");
      return false;
    }
  };
  const descarca = (e: React.MouseEvent, f: Fisier) => {
    if (!galerie()) return; // pe site merge legătura
    e.preventDefault();
    void peTelefon(f);
  };

  /** Descarcă pe rând; browserul poate întreba o dată dacă lași mai multe descărcări. */
  const descarcaMulte = async (fs: Fisier[]) => {
    if (galerie()) {
      let ok = 0;
      for (const f of fs) if (await peTelefon(f)) ok++;
      if (fs.length > 1 && ok === fs.length)
        setNota(
          fs.every((f) => /^(image|video)\//.test(f.tip))
            ? `Am pus toate cele ${ok} în galerie.`
            : `Am salvat toate cele ${ok} pe telefon.`,
        );
      return;
    }
    fs.forEach((f, i) =>
      setTimeout(() => {
        const a = document.createElement("a");
        a.href = leg(f, true);
        a.download = f.nume;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, i * 700),
    );
  };

  const pleacaDinDosar = (vechi: string, nou: string) => {
    setDosareNoi((d) =>
      nou
        ? d.map((x) => (x === vechi ? nou : x))
        : d.filter((x) => x !== vechi),
    );
    setDosar(nou);
  };

  const stergeDosarul = async (cuFisiere: boolean) => {
    const d = dosar;
    const ids = inDosar.map((f) => f.id);
    setStergDosar(false);
    pleacaDinDosar(d, "");
    if (!ids.length) return setNota(`Am șters dosarul „${d}”.`);
    if (cuFisiere)
      await stergeMulte(
        ids,
        `Am șters dosarul „${d}” și ${ids.length === 1 ? "fișierul din el" : `cele ${ids.length} fișiere din el`}.`,
      );
    else
      await mutaMulte(
        ids,
        "",
        `Am șters dosarul „${d}”. Fișierele au rămas, la Toate.`,
      );
  };

  const redenumesteDosarul = async () => {
    const d = dosar;
    const n = window
      .prompt("Nume nou pentru dosar", d)
      ?.replace(/[\\/]+/g, " ")
      .trim()
      .slice(0, 60);
    if (!n || n === d) return;
    setLista(
      (l) => l?.map((x) => (x.dosar === d ? { ...x, dosar: n } : x)) ?? l,
    );
    pleacaDinDosar(d, n);
    if (!inDosar.length) return;
    try {
      await cere(API, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ dosarVechi: d, dosar: n }),
      });
    } catch (e) {
      setNota((e as Error).message);
      void incarca();
    }
  };

  const faDosar = () => {
    const n = (nou ?? "")
      .replace(/[\\/]+/g, " ")
      .trim()
      .slice(0, 60);
    setNou(null);
    if (!n) return;
    setDosareNoi((d) => (d.includes(n) ? d : [...d, n]));
    setDosar(n);
  };

  return (
    <div
      ref={root}
      onDragOver={(e) => {
        e.preventDefault();
        setTrag(true);
      }}
      onDragLeave={() => setTrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setTrag(false);
        const fisiere = e.dataTransfer.files;
        // Intrările trebuie luate pe loc, înainte de orice așteptare.
        const citire = dinTras(e.dataTransfer.items);
        void citire
          .then(async (d) => {
            if (d) await urcaDosar(d);
            else if (fisiere.length) await urca(fisiere);
          })
          .catch(() =>
            setNota("Nu am putut citi dosarul. Încearcă cu butonul Încarcă dosar."),
          );
      }}
    >
      <div className={`${card} p-4 ${trag ? "border-[#C6FF4A]" : ""}`}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold">Fișierele tale</p>
            <p className="mt-0.5 text-[13px] text-[#A3A39C] tabular-nums">
              {lista
                ? `${lista.length} ${lista.length === 1 ? "fișier" : "fișiere"} · ${marime(loc?.ocupat ?? total)}${loc ? ` din ${marime(loc.limita)}` : ""}`
                : "Se încarcă…"}{" "}
              · le vezi doar tu
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              pozeOriginale() ? setAleg((a) => !a) : input.current?.click()
            }
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#C6FF4A] px-5 text-[15px] font-semibold text-[#0E0E0D] active:scale-[.98]"
          >
            <Icon d={UP} s={18} /> Încarcă
          </button>
          {poateDosar && (
            <button
              type="button"
              onClick={() => inputDosar.current?.click()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#2A2A28] px-4 text-[15px] font-semibold text-[#F4F4F1] hover:border-[#3A3A38] active:scale-[.98]"
            >
              <Icon d={DOSAR} s={18} /> Încarcă dosar
            </button>
          )}
          <input
            ref={(el) => {
              inputDosar.current = el;
              el?.setAttribute("webkitdirectory", "");
            }}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const f = Array.from(e.target.files ?? []);
              if (f.length)
                void urcaDosar(
                  f.map((file) => ({
                    file,
                    cale: file.webkitRelativePath || file.name,
                  })),
                );
              e.target.value = "";
            }}
          />
          <input
            ref={input}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void urca(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        {aleg && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={async () => {
                setAleg(false);
                try {
                  const f = await alegeDinPoze();
                  if (f.length) void urca(f);
                } catch {
                  setNota("Nu am putut deschide Poze. Mai încearcă o dată.");
                }
              }}
              className="min-h-11 rounded-xl bg-[#0E0E0D] px-3 text-[14px] font-semibold active:scale-[.98]"
            >
              Poze și video
              <span className="block text-[11.5px] font-normal text-[#A3A39C]">
                calitate originală
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAleg(false);
                input.current?.click();
              }}
              className="min-h-11 rounded-xl bg-[#0E0E0D] px-3 text-[14px] font-semibold active:scale-[.98]"
            >
              Alte fișiere
              <span className="block text-[11.5px] font-normal text-[#A3A39C]">
                documente, arhive
              </span>
            </button>
          </div>
        )}
        <p className="mt-2 text-[12.5px] text-[#6E6E68]">
          Orice fel: documente, poze, video, arhive.{" "}
          {dosar
            ? `Ce urci acum intră în dosarul „${dosar}”.`
            : poateDosar
              ? "Le poți și trage aici, chiar și dosare întregi."
              : "Pe calculator le poți și trage aici."}
        </p>

        {urcari.length > 0 && (
          <div className="mt-3 flex flex-col gap-2">
            {urcari.map((u) => (
              <div
                key={u.cheie}
                className="rounded-xl bg-[#0E0E0D] px-3 py-2.5"
              >
                <div className="flex items-center gap-2 text-[13.5px]">
                  <span className="min-w-0 flex-1 truncate">{u.nume}</span>
                  {u.eroare ? (
                    <button
                      type="button"
                      className="min-h-9 text-[#A3A39C]"
                      onClick={() =>
                        setUrcari((x) => x.filter((y) => y.cheie !== u.cheie))
                      }
                    >
                      Închide
                    </button>
                  ) : (
                    <>
                      <span className="tabular-nums text-[#A3A39C]">
                        {Math.round(u.procent)}%
                      </span>
                      <button
                        type="button"
                        className="min-h-9 px-1 text-[#A3A39C]"
                        onClick={() => u.opreste.abort()}
                      >
                        Oprește
                      </button>
                    </>
                  )}
                </div>
                {u.eroare ? (
                  <p className="mt-1 text-[12.5px] text-[#FF8A80]">
                    {u.eroare}
                  </p>
                ) : (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#262624]">
                    <i
                      className="block h-full bg-[#C6FF4A] transition-[width]"
                      style={{ width: `${u.procent}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          className={chip(!dosar)}
          onClick={() => setDosar("")}
        >
          Toate
        </button>
        {dosare.map((d) => (
          <button
            key={d}
            type="button"
            className={chip(dosar === d)}
            onClick={() => setDosar(d)}
          >
            {d}
          </button>
        ))}
        {nou === null ? (
          <button
            type="button"
            className={chip(false)}
            onClick={() => setNou("")}
          >
            + Dosar nou
          </button>
        ) : (
          <form
            className="flex shrink-0 gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              faDosar();
            }}
          >
            <input
              autoFocus
              value={nou}
              onChange={(e) => setNou(e.target.value)}
              placeholder="Nume dosar"
              className={`${inp} !w-40 !py-1.5`}
            />
            <button className="min-h-9 rounded-full bg-[#262624] px-3.5 text-[13.5px] font-semibold">
              Gata
            </button>
          </form>
        )}
      </div>

      {dosar && (
        <div className="mt-2 flex items-center gap-0.5 pl-1">
          <span className="min-w-0 flex-1 truncate text-[13px] text-[#A3A39C]">
            Dosarul „{dosar}” ·{" "}
            {inDosar.length === 1 ? "1 fișier" : `${inDosar.length} fișiere`}
          </span>
          <button
            type="button"
            className="min-h-9 shrink-0 rounded-full px-2.5 text-[13.5px] font-semibold text-[#CFCFC8] hover:bg-[#1E1E1D]"
            onClick={() => void redenumesteDosarul()}
          >
            Redenumește
          </button>
          <button
            type="button"
            className="min-h-9 shrink-0 rounded-full px-2.5 text-[13.5px] font-semibold text-[#FF8A80] hover:bg-[#1E1E1D]"
            onClick={() =>
              inDosar.length ? setStergDosar(true) : void stergeDosarul(false)
            }
          >
            Șterge dosarul
          </button>
        </div>
      )}
      {dosar && stergDosar && (
        <div className={`${card} mt-2 p-3.5`}>
          <p className="text-[14.5px]">
            Ce faci cu{" "}
            {inDosar.length === 1
              ? "fișierul"
              : `cele ${inDosar.length} fișiere`}{" "}
            din „{dosar}”?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-10 rounded-full bg-[#FF453A] px-4 text-[14px] font-semibold text-white"
              onClick={() => void stergeDosarul(true)}
            >
              Le șterg și pe ele
            </button>
            <button
              type="button"
              className="min-h-10 rounded-full bg-[#262624] px-4 text-[14px] font-semibold"
              onClick={() => void stergeDosarul(false)}
            >
              Le păstrez, șterg doar dosarul
            </button>
            <button
              type="button"
              className="min-h-10 px-2 text-[14px] text-[#A3A39C]"
              onClick={() => setStergDosar(false)}
            >
              Nu
            </button>
          </div>
        </div>
      )}

      {(lista?.length ?? 0) > 6 && (
        <input
          value={cauta}
          onChange={(e) => setCauta(e.target.value)}
          placeholder="Caută după nume"
          className={`${inp} mt-2`}
        />
      )}

      {nota && <p className="mt-2 px-1 text-[13px] text-[#A3A39C]">{nota}</p>}
      {eroare && (
        <p className="mt-3 rounded-xl border border-[#4A2A28] bg-[#1A1110] p-3 text-[14px] text-[#FFB4AB]">
          {eroare}
        </p>
      )}

      {!!lista?.length && (
        <div className="mt-3 flex min-h-9 items-center gap-1 px-1">
          {alese === null ? (
            <button
              type="button"
              className="min-h-9 rounded-full px-3 text-[13.5px] font-semibold text-[#CFCFC8] hover:bg-[#1E1E1D]"
              onClick={() => {
                setAlese(new Set());
                setDeschis(null);
              }}
            >
              Selectează
            </button>
          ) : (
            <>
              <span className="mr-auto px-2 text-[13.5px] font-semibold tabular-nums">
                {alese.size === 0
                  ? "Alege fișierele"
                  : alese.size === 1
                    ? "1 selectat"
                    : `${alese.size} selectate`}
              </span>
              <button
                type="button"
                className="min-h-9 rounded-full px-3 text-[13.5px] font-semibold text-[#CFCFC8] hover:bg-[#1E1E1D]"
                onClick={() =>
                  setAlese((a) => {
                    const n = new Set(a ?? []);
                    for (const f of vizibile)
                      if (toateAlese) n.delete(f.id);
                      else n.add(f.id);
                    return n;
                  })
                }
              >
                {toateAlese ? "Niciunul" : "Toate"}
              </button>
              <button
                type="button"
                className="min-h-9 rounded-full px-3 text-[13.5px] font-semibold text-[#C6FF4A] hover:bg-[#1E1E1D]"
                onClick={() => {
                  setAlese(null);
                  setStergAlese(false);
                }}
              >
                Gata
              </button>
            </>
          )}
        </div>
      )}
      {alese && alese.size > 0 && (
        <div className={`${card} mt-2 p-3`}>
          {stergAlese ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-[14px]">
                Ștergi de tot{" "}
                {alese.size === 1 ? "fișierul ales" : `${alese.size} fișiere`}?
              </span>
              <button
                type="button"
                className="min-h-10 rounded-full bg-[#FF453A] px-4 text-[14px] font-semibold text-white"
                onClick={() => {
                  const ids = [...alese];
                  setStergAlese(false);
                  setAlese(null);
                  void stergeMulte(
                    ids,
                    ids.length === 1
                      ? "Am șters fișierul."
                      : `Am șters ${ids.length} fișiere.`,
                  );
                }}
              >
                Da, șterge
              </button>
              <button
                type="button"
                className="min-h-10 px-2 text-[14px] text-[#A3A39C]"
                onClick={() => setStergAlese(false)}
              >
                Nu
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value="__"
                aria-label="Mută în dosar"
                onChange={(e) => {
                  const d = e.target.value === "_" ? "" : e.target.value;
                  const ids = [...alese];
                  setAlese(null);
                  void mutaMulte(
                    ids,
                    d,
                    `Am mutat ${ids.length === 1 ? "fișierul" : `${ids.length} fișiere`} ${d ? `în „${d}”` : "la Fără dosar"}.`,
                  );
                }}
                className="min-h-10 rounded-full border border-[#2A2A28] bg-[#0E0E0D] px-3.5 text-[14px] font-semibold text-[#F4F4F1]"
              >
                <option value="__" disabled>
                  Mută în…
                </option>
                <option value="_">Fără dosar</option>
                {dosare.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="min-h-10 rounded-full bg-[#262624] px-4 text-[14px] font-semibold"
                onClick={() =>
                  void descarcaMulte(
                    (lista ?? []).filter((f) => alese.has(f.id)),
                  )
                }
              >
                Descarcă
              </button>
              <button
                type="button"
                className="min-h-10 rounded-full px-4 text-[14px] font-semibold text-[#FF8A80]"
                onClick={() => setStergAlese(true)}
              >
                Șterge
              </button>
            </div>
          )}
        </div>
      )}

      <div className={`${card} mt-2 overflow-hidden`}>
        {lista === null && (
          <p className="p-4 text-[14px] text-[#A3A39C]">
            Se încarcă fișierele…
          </p>
        )}
        {lista && vizibile.length === 0 && (
          <p className="p-4 text-[14px] text-[#A3A39C]">
            {lista.length === 0
              ? "Încă nimic aici. Apasă Încarcă."
              : cauta
                ? "Nimic cu numele ăsta."
                : "Dosarul e gol."}
          </p>
        )}
        {vizibile.map((f) => {
          const k = fel(f);
          const des = deschis === f.id && !alese;
          const ales = !!alese?.has(f.id);
          return (
            <div key={f.id} className="border-[#222220] [&+&]:border-t">
              <div className="flex min-h-[64px] items-center gap-1 pr-2">
                <button
                  type="button"
                  aria-expanded={alese ? undefined : des}
                  aria-pressed={alese ? ales : undefined}
                  onClick={() =>
                    alese ? comuta(f.id) : setDeschis(des ? null : f.id)
                  }
                  className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3.5 text-left"
                >
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#1E1E1D] text-[#C6FF4A]">
                    {mic(f) ? (
                      <img
                        src={mic(f)}
                        alt=""
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <Icon d={ICON[k]} />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="truncate text-[15px] font-semibold">
                      {f.nume}
                    </span>
                    <span className="truncate text-[12.5px] text-[#A3A39C]">
                      {marime(f.marime)} · {cand(f.creat)}
                      {!dosar && f.dosar ? ` · ${f.dosar}` : ""}
                    </span>
                  </span>
                </button>
                {alese ? (
                  <button
                    type="button"
                    onClick={() => comuta(f.id)}
                    aria-label={`${ales ? "Scoate" : "Alege"} ${f.nume}`}
                    className="grid size-11 shrink-0 place-items-center"
                  >
                    <span
                      className={`grid size-6 place-items-center rounded-full border-2 ${ales ? "border-[#C6FF4A] bg-[#C6FF4A] text-[#0E0E0D]" : "border-[#4A4A46]"}`}
                    >
                      {ales && <Icon d="M5 12.5l4.5 4.5L19 7.5" s={14} />}
                    </span>
                  </button>
                ) : (
                  <a
                    href={leg(f, true)}
                    onClick={(e) => descarca(e, f)}
                    aria-label={`Descarcă ${f.nume}`}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-[#CFCFC8] hover:bg-[#1E1E1D]"
                  >
                    <Icon d={DOWN} s={20} />
                  </a>
                )}
              </div>
              {des && (
                <div className="border-t border-[#222220] bg-[#111110] px-3.5 py-3">
                  {k === "poza" && (
                    <img
                      src={leg(f)}
                      alt={f.nume}
                      className="mb-3 max-h-[360px] w-full rounded-xl object-contain"
                    />
                  )}
                  {k === "video" && (
                    <video
                      src={leg(f)}
                      controls
                      playsInline
                      preload="metadata"
                      className="mb-3 max-h-[360px] w-full rounded-xl bg-black"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={leg(f)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-10 items-center rounded-full bg-[#262624] px-4 text-[14px] font-semibold"
                    >
                      Deschide
                    </a>
                    <a
                      href={leg(f, true)}
                      onClick={(e) => descarca(e, f)}
                      className="inline-flex min-h-10 items-center rounded-full bg-[#262624] px-4 text-[14px] font-semibold"
                    >
                      Descarcă
                    </a>
                    <button
                      type="button"
                      className="min-h-10 rounded-full bg-[#262624] px-4 text-[14px] font-semibold"
                      onClick={() => {
                        const n = window.prompt("Nume nou", f.nume)?.trim();
                        if (n && n !== f.nume) void schimba(f, { nume: n });
                      }}
                    >
                      Redenumește
                    </button>
                    {sterg === f.id ? (
                      <>
                        <button
                          type="button"
                          className="min-h-10 rounded-full bg-[#FF453A] px-4 text-[14px] font-semibold text-white"
                          onClick={() => void sterge(f)}
                        >
                          Da, șterge de tot
                        </button>
                        <button
                          type="button"
                          className="min-h-10 px-2 text-[14px] text-[#A3A39C]"
                          onClick={() => setSterg(null)}
                        >
                          Nu
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="min-h-10 rounded-full px-4 text-[14px] font-semibold text-[#FF8A80]"
                        onClick={() => setSterg(f.id)}
                      >
                        Șterge
                      </button>
                    )}
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-[13px] text-[#A3A39C]">
                    Dosar
                    <select
                      value={f.dosar}
                      onChange={(e) =>
                        void schimba(f, { dosar: e.target.value })
                      }
                      className="min-h-10 flex-1 rounded-xl border border-[#2A2A28] bg-[#0E0E0D] px-3 text-[16px] text-[#F4F4F1]"
                    >
                      <option value="">Fără dosar</option>
                      {dosare.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

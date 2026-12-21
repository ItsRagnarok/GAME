// Termenii și Confidențialitatea, citite în aplicație (fără browser).
// Sursa e aceeași ca pe site (/termeni.html, /confidentialitate.html). În aplicație vine o copie, ca pagina
// să apară pe loc și fără internet; în spate se ia varianta de pe server și se păstrează pentru data viitoare.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API } from "./api";
import { LEGAL_INCLUS } from "./legal-inclus";

export type Pagina = "termeni" | "confidentialitate";
export type Bucata = { text: string; b?: boolean; href?: string };
export type Bloc = { fel: "h1" | "h2" | "p" | "li" | "upd" | "box"; s: Bucata[] };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeaza = (t: string) =>
  t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });

/** Textul dintr-un bloc: bucăți simple, îngroșate (<b>, <strong>) și linkuri (<a>). */
function bucati(html: string): Bucata[] {
  const out: Bucata[] = [];
  const re = /<(b|strong|a)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  let i = 0;
  const simplu = (t: string, extra: Partial<Bucata> = {}) => {
    const text = decodeaza(t.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ");
    if (text) out.push({ text, ...extra });
  };
  for (let m = re.exec(html); m; m = re.exec(html)) {
    simplu(html.slice(i, m.index));
    if (m[1].toLowerCase() === "a") {
      const href = /href="([^"]+)"/i.exec(m[2] ?? "")?.[1];
      simplu(m[3], href ? { href: decodeaza(href) } : {});
    } else simplu(m[3], { b: true });
    i = m.index + m[0].length;
  }
  simplu(html.slice(i));
  if (out.length) {
    out[0].text = out[0].text.replace(/^\s+/, "");
    out[out.length - 1].text = out[out.length - 1].text.replace(/\s+$/, "");
  }
  return out.filter((x) => x.text);
}

/** Din pagina HTML: titlurile, paragrafele, punctele din liste și chenarele, în ordine. */
export function parseaza(html: string): Bloc[] {
  const corp = (/<main[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1] ?? html).replace(/<(script|style|nav|svg)[\s\S]*?<\/\1>/gi, "");
  const blocuri: Bloc[] = [];
  const re = /<(h1|h2|h3|p|li|div)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  for (let m = re.exec(corp); m; m = re.exec(corp)) {
    const tag = m[1].toLowerCase();
    const cls = /class="([^"]*)"/i.exec(m[2] ?? "")?.[1] ?? "";
    if (tag === "div" && !cls.split(" ").includes("box")) continue;
    const s = bucati(m[3]);
    if (!s.length) continue;
    const fel: Bloc["fel"] = tag === "div" ? "box" : tag === "h3" ? "h2" : tag === "p" && cls.includes("upd") ? "upd" : (tag as Bloc["fel"]);
    blocuri.push({ fel, s });
  }
  return blocuri;
}

const cheie = (p: Pagina) => `fulger-legal-${p}`;
const memorie: Partial<Record<Pagina, Bloc[]>> = {};

/** Ce arătăm pe loc: ultima variantă luată de pe server, altfel copia din aplicație. */
export async function legalStiut(p: Pagina): Promise<Bloc[]> {
  if (memorie[p]) return memorie[p];
  const salvat = await AsyncStorage.getItem(cheie(p)).catch(() => null);
  if (salvat) {
    try {
      const b = JSON.parse(salvat) as Bloc[];
      if (Array.isArray(b) && b.length) return (memorie[p] = b);
    } catch {}
  }
  return LEGAL_INCLUS[p];
}

/** Varianta de acum de pe server (null dacă nu se poate sau nu s-a schimbat nimic). */
export async function legalProaspat(p: Pagina): Promise<Bloc[] | null> {
  try {
    const r = await fetch(`${API}/${p}.html`, { cache: "no-store" });
    if (!r.ok) return null;
    const b = parseaza(await r.text());
    if (b.length < 5) return null;
    const vechi = JSON.stringify(memorie[p] ?? null);
    const nou = JSON.stringify(b);
    memorie[p] = b;
    void AsyncStorage.setItem(cheie(p), nou).catch(() => {});
    return vechi === nou ? null : b;
  } catch {
    return null;
  }
}

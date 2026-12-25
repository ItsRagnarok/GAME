import "server-only";
import { createHash } from "node:crypto";
import { TIME_ZONE } from "./format";
import { profileText, type Profile } from "./fulger-profil";
import { CARACTER } from "./caracter";
import { FUNCTII, IDENTITY, planText } from "./identitate";
import type { FulgerTurn } from "./fulger";

// Apelul vocal cu Fulger: vocea și ascultarea le face ElevenLabs (agentul „Fulger”),
// iar personalitatea, ora și discuția din chat i le dăm noi la fiecare apel.

const API = "https://api.elevenlabs.io/v1/convai";
const AGENT_NAME = "Fulger";

export class ApelError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

function key() {
  const k = process.env.ELEVENLABS_API_KEY?.trim();
  if (!k) throw new ApelError("Apelul nu e pornit încă. Lipsește cheia pentru voce.", 503);
  return k;
}

async function el<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "xi-api-key": key(), "content-type": "application/json", ...init.headers },
    cache: "no-store",
    // Dacă tace, nu așteptăm la nesfârșit: mementoul cu apel trebuie să ajungă la notificare.
    signal: init.signal ?? AbortSignal.timeout(8000),
  }).catch((err) => {
    console.error("ElevenLabs", path, err);
    throw new ApelError("Vocea nu răspunde acum. Mai încearcă peste un minut.");
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error("ElevenLabs", path, res.status, text.slice(0, 500));
    if (res.status === 401 || res.status === 403) throw new ApelError("Apelul nu poate porni acum: cheia pentru voce nu e bună.");
    if (res.status === 429) throw new ApelError("Vocea e ocupată acum. Mai încearcă peste un minut.");
    throw new ApelError(`Apelul n-a mers (${res.status}). Mai încearcă.`);
  }
  return res.json() as Promise<T>;
}

/** Modelul care vorbește în apel: Fulger pe Sonnet 5, Fulger Pro pe Opus 5.5 (ales la fiecare apel). */
export const LLM_APEL = { fulger: "claude-sonnet-5", pro: "claude-opus-5-5" } as const;

/** Setările agentului. Promptul real vine la fiecare apel (override), aici e doar o bază. */
const AGENT_CONFIG = {
  conversation_config: {
    agent: {
      first_message: "Salut. Te aud, zi.",
      language: "ro",
      prompt: { prompt: `Ești Fulger. Vorbești în română, scurt și firesc, ca un prieten la telefon.\n\n${IDENTITY}`, llm: LLM_APEL.fulger, reasoning_effort: "low" },
    },
    tts: { model_id: "eleven_v4_turbo" },
  },
  platform_settings: {
    // Agent privat: se poate vorbi cu el doar cu un bilet făcut de serverul nostru.
    auth: { enable_auth: true },
    overrides: {
      conversation_config_override: {
        agent: { first_message: true, language: true, prompt: { prompt: true, llm: true } },
        tts: { voice_id: true },
      },
    },
  },
};

/** Vocea aleasă de om din biblioteca ElevenLabs (o voce românească nativă), dacă e setată. */
const voice = () => {
  const id = process.env.ELEVENLABS_VOICE_ID?.trim();
  return id ? { voice_id: id, model_id: "eleven_v4_turbo" } : null;
};

let agentId: string | null = process.env.ELEVENLABS_AGENT_ID?.trim() || null;

/** Găsește agentul „Fulger” din contul ElevenLabs sau îl creează (o singură dată). */
async function agent(): Promise<string> {
  if (agentId) return agentId;
  const list = await el<{ agents: { agent_id: string; name: string; archived?: boolean }[] }>(
    `/agents?search=${encodeURIComponent(AGENT_NAME)}&page_size=30`,
  );
  const found = list.agents.find((a) => a.name === AGENT_NAME && !a.archived);
  if (found) {
    // Ne asigurăm că primește promptul nostru, chiar dacă a fost făcut de mână.
    const v = voice();
    await el(`/agents/${found.agent_id}`, {
      method: "PATCH",
      body: JSON.stringify({
        platform_settings: AGENT_CONFIG.platform_settings,
        conversation_config: { agent: { language: "ro" }, ...(v ? { tts: v } : {}) },
      }),
    });
    return (agentId = found.agent_id);
  }
  const made = await el<{ agent_id: string }>("/agents/create", {
    method: "POST",
    body: JSON.stringify({
      name: AGENT_NAME,
      ...AGENT_CONFIG,
      conversation_config: { ...AGENT_CONFIG.conversation_config, tts: voice() ?? AGENT_CONFIG.conversation_config.tts },
    }),
  });
  return (agentId = made.agent_id);
}

const VOICE = `Ești Fulger și acum vorbești cu omul la telefon, într-un apel vocal. Vorbești în română, ca un prieten deștept la telefon.

- Răspunsuri scurte: de obicei una-două propoziții. Omul te poate întrerupe oricând.
- Numele funcției „Chogni” se pronunță „Cogni”. Când îl spui, scrie-l mereu „Cogni”, niciodată „Chogni”, altfel vocea îl citește greșit.
- Totul se aude, nu se citește: fără liste, fără simboluri, fără linkuri, fără emoji și fără fețe zâmbitoare („:)”, „:))”), chiar dacă omul le folosește când scrie. Numerele, orele și datele le scrii în litere, cum le-ar spune un om („la trei și jumătate”).
- Scrii mereu româna corectă, cu toate diacriticele (ă, â, î, ș, ț), cuvinte întregi, fără prescurtări și fără cuvinte englezești când există unul românesc. Altfel vocea le pronunță greșit.
- Vorbești firesc, cu pauze naturale. Fără „Sigur!”, „Bună întrebare” sau „Cu plăcere să te ajut”.
- Dacă n-ai auzit bine, întrebi scurt. Dacă nu știi ceva sigur, spui că nu ești sigur.
- Nu spui ce ești decât dacă te întreabă direct; atunci spui sincer că ești un AI, Fulger.
- Dacă omul tace mult, poți întreba ceva scurt sau poți propune ceva legat de ce vorbeați.

${CARACTER}

${IDENTITY}

${FUNCTII}`;

/** Promptul complet pentru apel: vocea, ora, ce a setat omul și ce v-ați scris în chat. */
/** Ce unelte are în apel, după ce a conectat omul. */
export function callTools(c: { gmail: boolean; calendar: boolean }) {
  return [
    "În apel ai unelte. Înainte să folosești una, zi scurt ceva firesc („stai să mă uit”). Orele le dai în ISO 8601 cu fusul României (iarna +02:00, vara +03:00).",
    "- aminteste: pune un memento; la ora aia îi scrii în chat și primește notificare. Merge oricând îți cere. Dacă îți cere să-l suni la o oră, tot cu asta, cu suna: true; îl poți suna doar cu Cogni pornit, iar dacă unealta zice că e oprit îi spui să-l pornească din meniu. Dacă se răzgândește, îl anulezi tot cu ea, cu anuleaza: true și ora la care era pus; pentru altă oră, îl anulezi pe cel vechi și pui altul. La telefon pui doar mementouri de o singură dată: dacă vrea unul care se repetă, îi spui să ți-l ceară în chat.",
    c.gmail
      ? "- gmail_cauta și gmail_citeste: îi cauți și îi citești mailurile, pe toate adresele legate deodată. La telefon spui pe scurt de la cine e și despre ce (și pe ce adresă, dacă are mai multe), nu citești tot mailul. La telefon nu scrii și nu trimiți mailuri: dacă vrea, îi spui să ți-o ceară în chat, acolo îi scrii mailul și îl trimite el cu un buton."
      : "- Mailul nu e conectat. Dacă te întreabă de mailuri, spune-i că îl conectează din meniu, la Conexiuni (Gmail sau mailul de firmă), și după aia i le poți citi.",
    c.calendar
      ? "- calendar_vezi și calendar_adauga: îi vezi programul și îi pui întâlniri (doar dacă chiar asta vrea)."
      : "- Calendarul nu e conectat. Dacă te întreabă de program, spune-i că îl conectează din meniu, la Conexiuni.",
  ].join("\n");
}

export function callPrompt(history: FulgerTurn[], profile: Profile, memory = "", now = new Date(), unelte = "", pro = false, preturi = "") {
  const when = now.toLocaleString("ro-RO", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  const chat = history
    .slice(-30)
    .map((t) => `${t.role === "user" ? "Omul" : "Tu"}: ${t.content.replace(/\s+/g, " ").slice(0, 600)}`)
    .join("\n");
  return [
    VOICE,
    planText(pro),
    preturi,
    unelte,
    profileText(profile),
    memory,
    chat && `Ce v-ați scris în chat înainte de apel (cele mai noi la final). Continuă firesc de acolo, dar nu le repeta:\n${chat}`,
    // Ora stă la final, după chat: altfel mesajele vechi de noaptea trecută îl fac să creadă că e tot noapte.
    `Ora reală acum: ${when} (ora României). Mesajele din chat de mai sus pot fi de acum câteva ore sau zile, deci nu deduci ora din ele. Nu comentezi ora (că e târziu, că e devreme, că ar trebui să dormi) decât dacă omul aduce vorba sau chiar contează pentru ce vorbiți.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Primul lucru pe care îl spune, după oră și dacă ați mai vorbit. */
export function greeting(history: FulgerTurn[], now = new Date(), limba: "ro" | "en" = "ro") {
  const h = Number(now.toLocaleString("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hour12: false }));
  if (limba === "en") {
    if (history.length) return h >= 22 || h < 5 ? "Hey. Still up? Go on." : "Hey. I'm listening.";
    return h < 11 && h >= 5 ? "Good morning. I'm listening." : h >= 22 || h < 5 ? "Hey. What's keeping you up?" : "Hey. I'm listening.";
  }
  if (history.length) return h >= 22 || h < 5 ? "Salut. Încă treaz? Zi." : "Salut. Te aud, zi.";
  return h < 11 && h >= 5 ? "Bună dimineața. Te aud." : h >= 22 || h < 5 ? "Salut. Ce te ține treaz?" : "Salut. Te aud, zi.";
}

/** Biletul pentru un apel (WebRTC), valabil doar pentru agentul nostru. */
export async function callToken(): Promise<{ token: string; agentId: string }> {
  const id = await agent();
  const r = await el<{ token: string }>(`/conversation/token?agent_id=${encodeURIComponent(id)}`);
  return { token: r.token, agentId: id };
}

/** Cum apare contul în ElevenLabs: o amprentă scurtă, nu emailul. Cu ea numărăm minutele de apel ale fiecăruia. */
export function idApel(account: string): string {
  return createHash("sha256").update(`fulger-apel:${account.toLowerCase()}`).digest("hex").slice(0, 24);
}

/** Cât a vorbit contul la telefon de la `deLa` (ms), după ElevenLabs, și dacă are acum un apel deschis.
 * Apelurile încă deschise se socotesc cu cât au ținut până acum. Dacă ElevenLabs nu răspunde: 0 (apelul nu se blochează). */
export async function secundeApel(account: string, deLa: number): Promise<{ secunde: number; deschis: boolean; /** N-am putut întreba. */ eroare?: boolean }> {
  try {
    const id = await agent();
    const acum = Math.floor(Date.now() / 1000);
    let secunde = 0;
    let deschis = false;
    let cursor: string | null = null;
    for (let i = 0; i < 10; i++) {
      const qs = new URLSearchParams({ agent_id: id, user_id: idApel(account), call_start_after_unix: String(Math.floor(deLa / 1000)), page_size: "100" });
      if (cursor) qs.set("cursor", cursor);
      const r = await el<{ conversations?: { call_duration_secs?: number; status?: string; start_time_unix_secs?: number }[]; has_more?: boolean; next_cursor?: string | null }>(`/conversations?${qs}`, { signal: AbortSignal.timeout(5000) });
      for (const c of r.conversations ?? []) {
        const d = Number(c.call_duration_secs ?? 0);
        // Un apel încă deschis (sau abia închis, încă neprocesat): cât a ținut până acum. ElevenLabs oprește orice apel după 10 minute.
        const viu = (c.status === "initiated" || c.status === "in-progress" || c.status === "processing") && acum - Number(c.start_time_unix_secs ?? 0) < 15 * 60;
        if (viu && c.status !== "processing") deschis = true;
        secunde += viu && !d ? Math.max(0, acum - Number(c.start_time_unix_secs ?? acum)) : d;
      }
      if (!r.has_more || !r.next_cursor) break;
      cursor = r.next_cursor;
    }
    return { secunde, deschis };
  } catch (err) {
    console.error("Minute apel:", err);
    return { secunde: 0, deschis: false, eroare: true };
  }
}

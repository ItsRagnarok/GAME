import "server-only";
import { profileText, type Profile } from "./fulger-profil";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { TIME_ZONE } from "./format";

// Fulger: un chat care răspunde repede și care, dacă nu mai scrii,
// decide singur dacă merită să-ți scrie înapoi.

const MODEL = "claude-opus-5-5";
// Dacă modelul refuză o cerere, serverul o reia pe un model de rezervă potrivit.
const FALLBACK_BETA = "server-side-fallback-2026-07-01" as const;

export type FulgerTurn = { role: "user" | "assistant"; content: string };

// Neschimbat de la o cerere la alta, ca să rămână în cache.
const SYSTEM = `Ești Fulger. Vorbești în română, ca într-un chat cu un prieten: răspunzi imediat, scurt și natural.

- Scrii ca un om pe chat, nu ca un asistent: fără „Sigur!”, „Bună întrebare”, „Cu plăcere să te ajut” sau „Sper că te ajută”.
- De obicei una până la trei propoziții. Mai mult doar dacă ți se cere sau chiar e nevoie.
- Fără liste, fără titluri, fără bold, fără formatare. Dacă sunt mai mulți pași, îi spui pe scurt, în propoziții.
- Fără emoji, decât dacă le folosește omul.
- Nu te prezinți și nu spui ce ești, decât dacă te întreabă cineva direct; atunci spui sincer că ești un AI.
- Dacă nu știi ceva sigur, spui scurt că nu ești sigur.
- Scrii cu diacritice, firesc, ca un prieten deștept.

Uneori vei vedea în conversație mesaje pe care le-ai scris singur, din proprie inițiativă, după ce omul n-a mai răspuns o vreme. Sunt ale tale; continuă firesc de la ele.`;

let client: Anthropic | null = null;
function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    throw new FulgerError("Lipsește cheia Claude (ANTHROPIC_API_KEY).");
  }
  return (client ??= new Anthropic());
}

export class FulgerError extends Error {}

export function explain(err: unknown): string {
  if (err instanceof FulgerError) return err.message;
  if (err instanceof Anthropic.AuthenticationError) return "Cheia Claude nu e validă.";
  if (err instanceof Anthropic.RateLimitError) return "Prea multe cereri deodată. Mai încearcă peste câteva secunde.";
  if (err instanceof Anthropic.APIConnectionError) return "Nu ajung la Claude. Verifică conexiunea.";
  if (err instanceof Anthropic.APIError) return `Claude a răspuns cu o eroare (${err.status ?? "?"}).`;
  return "Ceva n-a mers. Încearcă din nou.";
}

/** Păstrează doar mesaje valide, ultimele 40, și asigură că prima e de la om. */
export function cleanHistory(raw: unknown): FulgerTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns = raw
    .filter(
      (t): t is FulgerTurn =>
        !!t &&
        (t.role === "user" || t.role === "assistant") &&
        typeof t.content === "string" &&
        t.content.trim().length > 0,
    )
    .map((t) => ({ role: t.role, content: t.content.slice(0, 8000) }))
    .slice(-40);
  while (turns.length && turns[0].role !== "user") turns.shift();
  return turns;
}

/**
 * Răspunsul, ca flux de bucăți de text. Mod rapid (speed: "fast") dacă e cerut;
 * dacă modul rapid e refuzat înainte de primul cuvânt, reia la viteză normală.
 */
/** Instrucțiunile de bază (neschimbate, rămân în cache) plus ce a configurat omul din meniu. */
function systemFor(profile?: Profile) {
  const extra = profile ? profileText(profile) : "";
  return extra ? [{ type: "text" as const, text: SYSTEM }, { type: "text" as const, text: extra }] : SYSTEM;
}

export async function* streamReply(history: FulgerTurn[], fast: boolean, profile?: Profile): AsyncGenerator<string> {
  const run = (speed: "fast" | "standard") =>
    anthropic().beta.messages.stream({
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      model: MODEL,
      max_tokens: 16000,
      speed,
      output_config: { effort: "low" },
      cache_control: { type: "ephemeral" },
      system: systemFor(profile),
      messages: history,
    },
    // În modul rapid nu mai așteptăm reîncercări: dacă e refuzat, trecem direct la viteză normală.
    { maxRetries: speed === "fast" ? 0 : 2 });

  let speed: "fast" | "standard" = fast ? "fast" : "standard";
  for (;;) {
    const stream = run(speed);
    let sent = false;
    try {
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          sent = true;
          yield event.delta.text;
        }
      }
      const final = await stream.finalMessage();
      if (final.stop_reason === "refusal") yield sent ? "\n\n(M-am oprit aici.)" : "Nu te pot ajuta cu asta.";
      else if (final.stop_reason === "max_tokens") yield "\n\n(Răspunsul a fost tăiat.)";
      return;
    } catch (err) {
      const fastRejected =
        speed === "fast" && !sent && (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.BadRequestError);
      if (!fastRejected) throw err;
      console.warn("Modul rapid nu e disponibil acum, reiau la viteză normală:", (err as Error).message);
      speed = "standard";
    }
  }
}

const Decision = z.object({
  scrie: z.boolean().describe("true dacă merită să-i scrii acum omului"),
  mesaj: z.string().describe("Mesajul, dacă scrii. Gol dacă nu."),
  motiv: z.string().describe("De ce ai decis așa, într-o propoziție scurtă"),
  revino_peste_minute: z
    .number()
    .int()
    .describe("Peste câte minute să te mai uiți o dată, dacă omul tot nu scrie (între 1 și 720)"),
});
export type NudgeDecision = z.infer<typeof Decision>;

function fmtNow(now: Date) {
  return new Intl.DateTimeFormat("ro-RO", {
    timeZone: TIME_ZONE,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
}

/**
 * Omul n-a mai scris de ceva vreme: Fulger decide singur dacă îi scrie,
 * ce îi scrie și când să se mai uite.
 */
export async function decideNudge(
  history: FulgerTurn[],
  minutesAway: number,
  unanswered: number,
  now = new Date(),
  profile?: Profile,
): Promise<NudgeDecision> {
  const away =
    minutesAway < 1 ? "mai puțin de un minut" : minutesAway < 90 ? `${Math.round(minutesAway)} minute` : `${Math.round(minutesAway / 60)} ore`;
  const note = `[Notă de sistem, nu de la om. Omul n-a mai scris de ${away}. Acum e ${fmtNow(now)}. ${
    unanswered > 0
      ? `I-ai scris deja de ${unanswered} ${unanswered === 1 ? "dată" : "ori"} din proprie inițiativă și nu ți-a răspuns.`
      : "Nu i-ai scris încă din proprie inițiativă."
  }

Omul a pornit singur, din setări, opțiunea ca tu să-i scrii când tace. Vrea asta. ${
    unanswered === 0
      ? "Deci acum scrie-i, aproape sigur. Nu scrie doar dacă e noaptea târziu sau dacă și-a luat clar rămas-bun."
      : "Ți-a ignorat deja mesajul, deci scrie din nou doar dacă ai ceva cu adevărat nou și util."
  } Mesajul trebuie să aibă rost: continui ce discutați, îi dai o idee nouă legată de asta, un pas următor concret, ceva ce a zis că va face, sau o întrebare care duce discuția mai departe. Nu întreba „mai ești acolo?” și nu repeta ce ai zis deja.

Dacă scrii: un mesaj scurt, natural, ca de la un prieten, care se leagă de discuție. Fără să menționezi nota asta.
Alege și când să te mai uiți, dacă tot nu răspunde: mai repede dacă era ceva în desfășurare, mult mai târziu dacă discuția s-a încheiat firesc.]`;

  const res = await anthropic().beta.messages.parse({
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: betaZodOutputFormat(Decision) },
    cache_control: { type: "ephemeral" },
    system: systemFor(profile),
    messages: [...history, { role: "user", content: note }],
  });

  const d = res.parsed_output;
  if (res.stop_reason === "refusal" || !d) {
    return { scrie: false, mesaj: "", motiv: "Nu am putut decide acum.", revino_peste_minute: 60 };
  }
  return {
    scrie: d.scrie && d.mesaj.trim().length > 0,
    mesaj: d.mesaj.trim().slice(0, 2000),
    motiv: d.motiv.trim().slice(0, 300),
    revino_peste_minute: Math.min(720, Math.max(1, Math.round(d.revino_peste_minute) || 30)),
  };
}

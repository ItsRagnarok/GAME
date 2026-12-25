import "server-only";
import { noteazaCost } from "./consum";

// Modelul nou de la Google, deocamdată doar la examenul din admin: îl comparăm cu Pro și Pro V3.2 pe aceleași situații.
// Cheia stă în Vercel (GEMINI_API_KEY) și trebuie să fie pe plan plătit: doar așa Google nu învață din conversații și doar așa e voie în Europa.
// store: false: conversația nu rămâne la ei. Fără unelte și fără internet cât îl probăm.

const MODEL = "gemini-helium";
const ADRESA = "https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse";

export class HeliumError extends Error {}

type Usage = { total_input_tokens?: number; total_cached_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number; total_tool_use_tokens?: number; total_tokens?: number };
type Eveniment = { event_type?: string; delta?: { type?: string; text?: string }; interaction?: { status?: string; usage?: Usage }; error?: { message?: string; code?: string | number } };

/** Gândirea se plătește ca textul scris. După total știm dacă e numărată deja în el. */
export function tokeni(u: Usage) {
  const tin = (u.total_input_tokens ?? 0) + (u.total_tool_use_tokens ?? 0);
  const cache = Math.min(u.total_cached_tokens ?? 0, tin);
  const scris = u.total_tokens ? Math.max(u.total_tokens - tin, u.total_output_tokens ?? 0) : (u.total_output_tokens ?? 0) + (u.total_thought_tokens ?? 0);
  return { input_tokens: tin - cache, cache_read_input_tokens: cache, output_tokens: scris };
}

/** Evenimentele din flux, oricum ar fi tăiate bucățile. */
async function* evenimente(corp: ReadableStream<Uint8Array>): AsyncGenerator<Eveniment> {
  const dec = new TextDecoder();
  let rest = "";
  for await (const b of corp as unknown as AsyncIterable<Uint8Array>) {
    rest += dec.decode(b, { stream: true });
    const l = rest.split(/\r?\n/);
    rest = l.pop()!;
    for (const x of l) {
      const d = x.startsWith("data:") ? x.slice(5).trim() : "";
      if (d && d !== "[DONE]") yield JSON.parse(d) as Eveniment;
    }
  }
}

export async function* streamHelium(system: string, mesaje: { role: "user" | "assistant"; text: string }[], gandire: "low" | "medium"): AsyncGenerator<string> {
  const cheie = process.env.GEMINI_API_KEY?.trim();
  if (!cheie) throw new HeliumError("Lipsește cheia Google (GEMINI_API_KEY în Vercel).");
  const t0 = Date.now();
  let r: Response;
  for (let i = 0; ; i++) {
    r = await fetch(ADRESA, {
      method: "POST",
      headers: { "x-goog-api-key": cheie, "content-type": "application/json", "api-revision": "2026-05-20" },
      body: JSON.stringify({
        model: MODEL,
        store: false,
        stream: true,
        system_instruction: system,
        input: mesaje.map((m) => ({ type: m.role === "user" ? "user_input" : "model_output", content: [{ type: "text", text: m.text }] })),
        generation_config: { thinking_level: gandire, max_output_tokens: 16_000 },
      }),
      signal: AbortSignal.timeout(120_000),
    });
    // Prea multe deodată sau aglomerat: mai așteaptă puțin, ca și celelalte modele din examen.
    if (i >= 2 || (r.status !== 429 && r.status < 500)) break;
    await r.body?.cancel();
    await new Promise((g) => setTimeout(g, 1500 * 2 ** i));
  }
  if (!r.ok || !r.body) {
    const m = ((await r.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? "";
    throw new HeliumError(r.status === 401 || r.status === 403 || /api key/i.test(m) ? "Google nu primește cheia." : `Google ${r.status}: ${m.slice(0, 160)}`);
  }
  let prim = 0;
  let stare = "";
  for await (const e of evenimente(r.body)) {
    if (e.error) throw new HeliumError(`Google: ${String(e.error.message ?? e.error.code).slice(0, 160)}`);
    if (e.event_type === "step.delta" && e.delta?.type === "text" && e.delta.text) {
      prim ||= Date.now() - t0;
      yield e.delta.text;
    }
    if (e.interaction?.usage && e.event_type === "interaction.completed") {
      stare = e.interaction.status ?? "completed";
      await noteazaCost(MODEL, tokeni(e.interaction.usage), { ms: Date.now() - t0, stop: stare, primul_cuvant_ms: prim || null, gandire });
    }
  }
  if (stare !== "completed") throw new HeliumError(`Răspunsul s-a oprit: ${stare || "fără final"}.`);
}

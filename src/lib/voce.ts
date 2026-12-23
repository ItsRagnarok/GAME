import "server-only";
import { mailCaText } from "./mail-bloc";
import { smsCaText } from "./sms";

// Mesajele vocale din chat: vocea omului devine text (ElevenLabs Scribe),
// iar la cerere răspunsul lui Fulger se aude cu vocea lui (aceeași voce ca la apel).

const API = "https://api.elevenlabs.io/v1";

export class VoceError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

function key() {
  const k = process.env.ELEVENLABS_API_KEY?.trim();
  if (!k) throw new VoceError("Mesajele vocale nu sunt pornite încă.", 503);
  return k;
}

/** Cel mai lung mesaj vocal: 3 minute. */
export const VOCAL_MAX_SEC = 180;
/** Cât de mare poate fi fișierul (3 minute încap ușor). */
export const VOCAL_MAX_BYTES = 4 * 1024 * 1024;

const MODEL_STT = process.env.ELEVENLABS_STT_MODEL?.trim() || "scribe_v3";

/** Transformă vocea în text, în română. */
export async function transcrie(audio: Blob, nume: string): Promise<string> {
  const cere = (model: string) => {
    const form = new FormData();
    form.append("file", audio, nume);
    form.append("model_id", model);
    form.append("language_code", "ro");
    form.append("tag_audio_events", "false");
    form.append("diarize", "false");
    return fetch(`${API}/speech-to-text`, {
      method: "POST",
      headers: { "xi-api-key": key() },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
  };
  let res = await cere(MODEL_STT);
  // Dacă modelul cel nou nu e pe contul ăsta, încercăm varianta dinainte.
  if ((res.status === 400 || res.status === 422) && MODEL_STT !== "scribe_v2") res = await cere("scribe_v2");
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    console.error("Scribe", res.status, t.slice(0, 400));
    if (res.status === 429) throw new VoceError("Sunt mulți oameni acum. Mai încearcă peste un minut.", 429);
    throw new VoceError("Nu am putut înțelege mesajul vocal. Mai încearcă o dată.");
  }
  const d = (await res.json()) as { text?: string };
  return (d.text ?? "").replace(/\s+/g, " ").trim();
}

/** Textul de citit: fără poze, linkuri lungi sau semne de formatare. */
export function deCitit(text: string): string {
  return smsCaText(mailCaText(text))
    .replace(/!\[[^\]]*]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>]/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, 1500);
}

/** Răspunsul lui Fulger, cu vocea lui (mp3). */
export async function spune(text: string): Promise<Response> {
  // Riko, vocea lui Fulger (aceeași ca la apel), dacă nu e setată alta
  const voce = process.env.ELEVENLABS_VOICE_ID?.trim() || "sSwv2upGfSkOv4UZzNq0";
  const cere = (model: string) =>
    fetch(`${API}/text-to-speech/${encodeURIComponent(voce)}/stream?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key(), "content-type": "application/json", accept: "audio/mpeg" },
      // modelul vechi nu primește codul de limbă
      body: JSON.stringify(model === "eleven_multilingual_v2" ? { text, model_id: model } : { text, model_id: model, language_code: "ro" }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  let res = await cere("eleven_v4_turbo");
  // Dacă modelul cel nou nu merge pe contul ăsta, încercăm cel vechi, care știe sigur română.
  if (!res.ok && res.status !== 429) {
    console.error("TTS v4", res.status, (await res.text().catch(() => "")).slice(0, 300));
    res = await cere("eleven_multilingual_v2");
  }
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => "");
    console.error("TTS", res.status, t.slice(0, 400));
    if (res.status === 429) throw new VoceError("Vocea e ocupată acum. Mai încearcă peste un minut.", 429);
    throw new VoceError("Nu am putut citi răspunsul acum.");
  }
  return res;
}

// Legătura cu serverul lui Fulger. Cheia Claude stă doar pe server; aici e doar codul tău de acces.
import Constants from "expo-constants";
import { fetch as streamFetch } from "expo/fetch";
import * as SecureStore from "expo-secure-store";
import type { Profile } from "./profil";

export const API: string = (Constants.expoConfig?.extra?.api as string) ?? "https://fulger.electrofield.ro";
const CODE_KEY = "fulger-cod";

export type Turn = { role: "user" | "assistant"; content: string };
export type Decision = { scrie: boolean; mesaj: string; motiv: string; revino_peste_minute: number };

let code: string | null = null;

export async function loadCode(): Promise<string | null> {
  code = await SecureStore.getItemAsync(CODE_KEY).catch(() => null);
  return code;
}

const auth = (): Record<string, string> => (code ? { authorization: `Basic ${btoa(`fulger:${code}`)}` } : {});

/** Protecția Vercel (Security Checkpoint) răspunde cu 403 și o pagină de verificare. */
export const BLOCKED = "Serverul a blocat cererea (protecția Vercel). Dezactivează „Bot Protection” la proiect sau scrie-mi și o rezolvăm.";

/** Verifică codul pe server și, dacă e bun, îl ține minte în spațiul securizat al telefonului. */
export async function login(input: string): Promise<"ok" | "bad" | "blocked"> {
  const res = await fetch(`${API}/api/fulger/intra`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code: input }),
  });
  if (res.status === 403) return "blocked";
  if (!res.ok) return "bad";
  code = input;
  await SecureStore.setItemAsync(CODE_KEY, input);
  return "ok";
}

export async function logout() {
  code = null;
  await SecureStore.deleteItemAsync(CODE_KEY).catch(() => {});
}

const ERROR_MARK = "\u0000";

/** Răspunsul lui, cuvânt cu cuvânt. onText primește tot textul de până acum. */
export async function streamReply(history: Turn[], profile: Profile, onText: (text: string) => void, signal: AbortSignal): Promise<string> {
  const res = await streamFetch(`${API}/api/fulger`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth() },
    body: JSON.stringify({ history, fast: true, profile }),
    signal,
  });
  if (res.status === 401) throw new Error("Codul de acces nu mai e valid. Ieși și intră din nou.");
  if (res.status === 403) throw new Error(BLOCKED);
  if (!res.ok || !res.body) throw new Error((await res.text()) || "Ceva n-a mers.");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let reply = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    reply += decoder.decode(value, { stream: true });
    const err = reply.indexOf(ERROR_MARK);
    if (err >= 0) throw new Error(reply.slice(err + 1) || "Ceva n-a mers.");
    onText(reply);
  }
  return reply;
}

/** Biletul pentru un apel vocal, plus ce trebuie să știe el (ora, profilul, chatul). */
export async function startCall(history: Turn[], profile: Profile): Promise<{ token: string; prompt: string; firstMessage: string }> {
  const res = await fetch(`${API}/api/fulger/apel`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth() },
    body: JSON.stringify({ history: history.slice(-30), profile }),
  });
  if (res.status === 403) throw new Error(BLOCKED);
  if (res.status === 401) throw new Error("Codul de acces nu mai e valid. Ieși și intră din nou.");
  const d = (await res.json().catch(() => ({ error: `Eroare ${res.status}` }))) as { token?: string; prompt?: string; firstMessage?: string; error?: string };
  if (!res.ok || !d.token) throw new Error(d.error || "Nu pot porni apelul acum.");
  return { token: d.token, prompt: d.prompt ?? "", firstMessage: d.firstMessage ?? "Salut. Te aud, zi." };
}

/** Fulger decide dacă îți scrie (și ce), la momentul „at”. */
export async function decide(body: { history: Turn[]; minutesAway: number; unanswered: number; at?: number; profile: Profile }): Promise<Decision> {
  const res = await fetch(`${API}/api/fulger/nudge`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth() },
    body: JSON.stringify(body),
  });
  if (res.status === 403) throw new Error(BLOCKED);
  const d = (await res.json().catch(() => ({ error: `Eroare ${res.status}` }))) as Decision | { error: string };
  if ("error" in d) throw new Error(d.error);
  return d;
}

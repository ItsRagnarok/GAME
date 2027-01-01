// Pe Android plata se face cu cardul, pe pagina de plată deschisă în browser. Serverul află de plată și deschide contul.
import * as WebBrowser from "expo-web-browser";
import { cere, eu, tineSesiune } from "./api";
import type { Pachet } from "./plata";
import { C } from "./theme";

const BANI: Record<Pachet, number> = { fulger: 9999, pro: 24999 };

/** Deschide plata. „platit”: contul are deja abonament (a plătit mai devreme și n-am aflat). */
export async function deschidePlata(pachet: Pachet): Promise<{ ok: true; platit: boolean } | { ok: false; error: string }> {
  try {
    const r = await cere(pachet === "pro" ? "/api/plata/pro" : "/api/plata/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bani: BANI[pachet], app: 1 }) });
    const d = (await r.json().catch(() => ({}))) as { url?: string; pro?: boolean; platit?: boolean; error?: string };
    if (r.ok && (d.platit || d.pro)) return { ok: true, platit: true };
    if (!r.ok || !d.url) return { ok: false, error: d.error || "Nu am putut deschide plata. Mai încearcă." };
    await WebBrowser.openBrowserAsync(d.url, { toolbarColor: C.bg, controlsColor: C.lime, createTask: false });
    return { ok: true, platit: false };
  } catch {
    return { ok: false, error: "Nu m-am putut conecta. Mai încearcă." };
  }
}

/** A ajuns plata? Dacă da, telefonul primește sesiunea nouă și contul e deschis. */
export async function plataAjunsa(): Promise<{ pro: boolean } | null> {
  const r = await cere("/api/plata/acces", { headers: { "x-fulger-nativ": "1" } }).catch(() => null);
  const d = r?.ok ? ((await r.json().catch(() => null)) as { ok?: boolean; sesiune?: string } | null) : null;
  if (!d?.ok || !d.sesiune) return null;
  await tineSesiune(d.sesiune);
  return { pro: (await eu())?.pro === true };
}

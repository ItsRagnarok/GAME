import { linkOk } from "@/lib/auth";
import { q } from "@/lib/d1";
import { MetaError, butonOn, leagaInsta } from "@/lib/instagram";
import { originOf } from "@/lib/push";

const MSG: Record<string, string> = {
  ok: "Gata, Instagram e legat.",
  nebifat: "N-ai bifat voia de a posta. Mai încearcă din Fulger și las-o bifată.",
  anulat: "Legarea a fost anulată.",
  eroare: "N-a mers legarea. Verifică să fie cont profesional și mai încearcă din Fulger.",
};
const pagina = (r: string) =>
  new Response(
    `<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fulger</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0E0E0D;color:#F4F4F1;font:500 17px/1.45 system-ui,sans-serif;text-align:center;padding:24px"><div style="max-width:340px"><svg width="56" height="56" viewBox="0 0 24 24" fill="#C6FF4A" aria-hidden="true"><path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z"/></svg><p style="margin:18px 0 6px;font-size:20px;font-weight:700">${MSG[r] ?? MSG.eroare}</p><p style="margin:0;color:#A3A39C">Te poți întoarce în Fulger.</p></div></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );

/** Instagram se întoarce aici după ce omul a dat voie. Aplicația află singură (vezi conecteaza?gata=). */
export async function GET(request: Request) {
  const u = new URL(request.url).searchParams;
  const [payload, sig] = (u.get("state") ?? "").split(".");
  if (!butonOn() || !payload || !(await linkOk(`instagram:${payload}`, sig ?? null))) return pagina("anulat");
  const s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { a: string; e: number; n: string };
  if (!(s.e > Date.now())) return pagina("anulat");
  let r = "anulat";
  const code = u.get("code");
  if (code)
    try {
      await leagaInsta(s.a, code, originOf(request));
      r = "ok";
    } catch (err) {
      r = err instanceof MetaError && err.message === "nebifat" ? "nebifat" : "eroare";
      console.error("Legare Instagram:", err);
    }
  await q("INSERT INTO settings (account, key, value) VALUES (?, 'instagram-raspuns', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [s.a, JSON.stringify({ n: s.n, r })]).catch((err) => console.error("Legare Instagram:", err));
  return pagina(r);
}

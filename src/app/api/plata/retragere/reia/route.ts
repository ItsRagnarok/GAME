import { originOf, verifyQstash } from "@/lib/push";
import { anunta, continua, rezervata } from "@/lib/retragere";

/**
 * Chemat de QStash când un pas al unei retrageri n-a mers din prima (Stripe, emailul): face doar ce a rămas.
 * `plasa`: trezirea pusă la fiecare retragere, pentru cazul în care serverul a căzut la jumătate.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  let b: { id?: unknown; plasa?: unknown } | null = null;
  try {
    b = JSON.parse(raw);
  } catch {}
  const r = typeof b?.id === "string" ? await continua(b.id, originOf(request), b.plasa === true) : null;
  if (r) await anunta(r);
  // altcineva lucrează la ea (sau a căzut la jumătate) ori reluarea n-a putut fi programată: QStash mai încearcă singur
  if (r && (rezervata(r) || r.nereluata)) return new Response("Mai încearcă", { status: 503 });
  return new Response("ok");
}

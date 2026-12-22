import { originOf, verifyQstash } from "@/lib/push";
import { anunta, continua } from "@/lib/retragere";

/** Chemat de QStash când un pas al unei retrageri n-a mers din prima (Stripe, emailul): face doar ce a rămas. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  let id = "";
  try {
    id = String(JSON.parse(raw)?.id ?? "");
  } catch {}
  const r = id ? await continua(id, originOf(request)) : null;
  if (r) await anunta(r);
  return new Response("ok");
}

import { createHmac } from "node:crypto";
import { after } from "next/server";
import { serverSecret } from "@/lib/auth";
import { cleanEmail, emailOk } from "@/lib/conturi";
import { originOf } from "@/lib/push";
import { anunta, cerere } from "@/lib/retragere";
import { numeCurat } from "@/lib/retragere-text";

/**
 * Retragerea de pe pagina publică (fulger.app/retragere), pentru cine nu mai poate intra în cont.
 * Răspunsul e același și dacă nu există contul; cererea o verifică adminul.
 */
export async function POST(request: Request) {
  const b = await request.json().catch(() => null);
  const en = b?.en === true;
  const nu = (error: string, status: number, camp?: string) => Response.json({ error, camp }, { status, headers: { "cache-control": "no-store" } });
  const nume = numeCurat(b?.nume);
  const email = cleanEmail(b?.email);
  if (!nume) return nu(en ? "Write your name, letters only." : "Scrie-ți numele, doar cu litere.", 400, "nume");
  if (!emailOk(email)) return nu(en ? "That email doesn't look right." : "Emailul nu e scris bine.", 400, "email");
  try {
    const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    const amprenta = createHmac("sha256", serverSecret() || "fulger").update(ip).digest("hex").slice(0, 16);
    const r = await cerere({ nume, email, en, abonament: b?.abonament === "fulger" ? "fulger" : "pro" }, amprenta, originOf(request));
    if (!r) return nu(en ? "Too many requests today. Write to us at contact@fulger.app and it counts just the same." : "Prea multe cereri azi. Scrie-ne la contact@fulger.app, e la fel de bun.", 429);
    after(() => anunta(r));
    return Response.json({ ok: true, cand: r.cand, email: r.email, trimis: !!r.mail }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Cerere de retragere:", err);
    return nu(en ? "We couldn't send it right now. Try again or write to us at contact@fulger.app." : "Nu am putut trimite acum. Mai încearcă sau scrie-ne la contact@fulger.app.", 502);
  }
}

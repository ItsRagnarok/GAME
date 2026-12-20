import { appleEmail, appleOn } from "@/lib/apple";
import { intraCu, pagina, stareCitita } from "@/lib/intrare";
import { originOf } from "@/lib/push";

/** Apple se întoarce aici cu un POST (formular). Mai departe, la fel ca la Google. */
export async function POST(request: Request) {
  const origin = originOf(request);
  const back = (e: string) => Response.redirect(`${origin}/login?eroare=${e}`, 303);
  if (!appleOn()) return back("config-apple");

  const f = await request.formData().catch(() => null);
  const code = f?.get("code");
  const { ok, app } = await stareCitita(typeof f?.get("state") === "string" ? (f!.get("state") as string) : null);
  // Omul a apăsat „Anulează” la Apple: vine doar cu „error”.
  if (!ok || typeof code !== "string") return app ? pagina("Intrarea a fost anulată.", "Întoarce-te în Fulger și mai încearcă.") : back("anulat");

  try {
    const email = await appleEmail(origin, code);
    if (!email) return app ? pagina("Apple n-a confirmat contul.", "Întoarce-te în Fulger și mai încearcă.") : back("apple");
    return await intraCu(request, origin, email, app);
  } catch (err) {
    console.error("Intrare Apple:", err);
    return app ? pagina("N-a mers intrarea.", "Întoarce-te în Fulger și mai încearcă.") : back("apple");
  }
}

import { googleOn, loginEmail } from "@/lib/google";
import { intraCu, pagina, stareCitita } from "@/lib/intrare";
import { originOf } from "@/lib/push";

/** Google se întoarce aici. Facem contul dacă nu există, apoi: chat dacă e plătit, altfel plata. */
export async function GET(request: Request) {
  const origin = originOf(request);
  const url = new URL(request.url);
  const back = (e: string) => Response.redirect(`${origin}/login?eroare=${e}`, 303);
  if (!googleOn()) return back("config");

  const code = url.searchParams.get("code");
  const { ok, app } = await stareCitita(url.searchParams.get("state"));
  if (!ok || !code) return app ? pagina("Intrarea a fost anulată.", "Întoarce-te în Fulger și mai încearcă.") : back("anulat");

  try {
    const email = await loginEmail(origin, code);
    if (!email) return app ? pagina("Google n-a confirmat contul.", "Întoarce-te în Fulger și mai încearcă.") : back("google");
    return await intraCu(request, origin, email, app);
  } catch (err) {
    console.error("Intrare Google:", err);
    return app ? pagina("N-a mers intrarea.", "Întoarce-te în Fulger și mai încearcă.") : back("google");
  }
}

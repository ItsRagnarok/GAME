import { session, sessionCookie } from "@/lib/auth";
import { isSecure } from "@/lib/abonament";
import { paginaInAplicatie } from "@/lib/intrare";
import { inregistreazaPlata } from "@/lib/plati";
import { getCheckout } from "@/lib/stripe";

/** Stripe se întoarce aici după plată: verificăm la Stripe și deschidem contul. Cine nu se mai întoarce: gasestePlata (plati.ts). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = (path: string, cookie?: string) =>
    new Response(null, { status: 303, headers: { location: new URL(path, url).toString(), ...(cookie ? { "set-cookie": cookie } : {}) } });
  const s = await session(request.headers);
  const id = url.searchParams.get("id");
  if (url.searchParams.get("app") === "1") {
    // plata pornită din aplicația de Android: aici doar o notăm, contul se deschide în aplicație
    if (!id) return paginaInAplicatie("Plata nu s-a făcut.", "Nu ți s-a luat nimic. Întoarce-te în aplicația Fulger.");
    try {
      const c = await getCheckout(id);
      const email = c.client_reference_id?.toLowerCase();
      if (c.status === "complete" && email && (await inregistreazaPlata(id, c, email))) return paginaInAplicatie("Gata, ai plătit.", "Întoarce-te în aplicația Fulger. Contul tău e deschis.");
    } catch (err) {
      console.error("După plată (din aplicație):", err);
    }
    return paginaInAplicatie("Verificăm plata.", "Întoarce-te în aplicația Fulger. Contul se deschide singur imediat ce ajunge.");
  }
  if (!id) return to(s ? "/plata" : "/login");
  try {
    const c = await getCheckout(id);
    const platitor = c.client_reference_id?.toLowerCase();
    if (!s) {
      // a plătit din linkul din email, pe un telefon unde nu era logat: deschidem contul și îl logăm
      if (c.status !== "complete" || !platitor) return to("/login");
      const pana = await inregistreazaPlata(id, c, platitor);
      // linkul rămâne bun și după ce abonamentul s-a oprit (s-a retras și și-a primit banii): atunci nu mai deschide nimic
      if (!pana) return to("/login");
      return to("/chat?bun-venit=1", await sessionCookie({ email: platitor, paidUntil: pana, remember: true }, isSecure(request)));
    }
    const email = s.email.toLowerCase();
    if (c.status !== "complete" || !platitor) return to("/plata?eroare=1");
    const pana = await inregistreazaPlata(id, c, platitor);
    // a plătit pentru alt cont decât cel în care e intrat aici: plata e notată la contul ei, aici nu se schimbă nimic
    if (platitor !== email) return to("/plata?eroare=1");
    if (!pana) return to("/plata");
    return to("/chat?bun-venit=1", await sessionCookie({ ...s, demo: false, email, paidUntil: pana }, isSecure(request)));
  } catch (err) {
    console.error("După plată:", err);
    return to(s ? "/plata?eroare=1" : "/login");
  }
}

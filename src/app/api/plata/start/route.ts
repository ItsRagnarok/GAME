import { session } from "@/lib/auth";
import { limbaCont } from "@/lib/limba";
import { deschidePlata } from "@/lib/plati";
import { priceBani, priceLabel, stripeOn } from "@/lib/stripe";

/** Deschide pagina de plată Stripe pentru contul din sesiune. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră mai întâi în cont." }, { status: 401 });
  if (!stripeOn()) return Response.json({ error: "Plata nu e pornită încă." }, { status: 503 });
  // prețul văzut pe ecran nu mai e cel de acum (pagină deschisă de dinainte să se schimbe): nu deschidem plata pe tăcute
  const corp = await request.json().catch(() => null);
  const vazut = corp?.bani;
  if (typeof vazut === "number" && vazut !== priceBani()) return Response.json({ error: `Prețul s-a schimbat: Fulger e acum ${priceLabel()} pe lună. Nu s-a luat nicio plată.`, pret: true }, { status: 409 });
  try {
    const email = s.email.toLowerCase();
    const url = await deschidePlata(email, new URL(request.url).origin, { app: corp?.app === 1, en: (await limbaCont(email).catch(() => "ro")) === "en" });
    return Response.json({ url, ...(url.endsWith("/api/plata/verifica") ? { platit: true } : {}) });
  } catch (err) {
    console.error("Plată:", err);
    return Response.json({ error: "Nu am putut deschide plata. Mai încearcă." }, { status: 500 });
  }
}

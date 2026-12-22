import { session } from "@/lib/auth";
import { findUser } from "@/lib/conturi";
import { limbaCont } from "@/lib/limba";
import { checkout, priceBani, priceLabel, stripeOn } from "@/lib/stripe";

/** Deschide pagina de plată Stripe pentru contul din sesiune. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră mai întâi în cont." }, { status: 401 });
  if (!stripeOn()) return Response.json({ error: "Plata nu e pornită încă." }, { status: 503 });
  // prețul văzut pe ecran nu mai e cel de acum (pagină deschisă de dinainte de 1 ianuarie): nu deschidem plata pe tăcute
  const vazut = (await request.json().catch(() => null))?.bani;
  if (typeof vazut === "number" && vazut !== priceBani()) return Response.json({ error: `Prețul s-a schimbat: Fulger e acum ${priceLabel()} pe lună. Nu s-a luat nicio plată.`, pret: true }, { status: 409 });
  try {
    const email = s.email.toLowerCase();
    const u = await findUser(email).catch(() => null);
    const { url } = await checkout(email, new URL(request.url).origin, u?.stripe_customer ?? null, null, false, (await limbaCont(email).catch(() => "ro")) === "en");
    return Response.json({ url });
  } catch (err) {
    console.error("Plată:", err);
    return Response.json({ error: "Nu am putut deschide plata. Mai încearcă." }, { status: 500 });
  }
}

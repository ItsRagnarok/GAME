import { session } from "@/lib/auth";
import { findUser } from "@/lib/conturi";
import { checkout, stripeOn } from "@/lib/stripe";

/** Deschide pagina de plată Stripe pentru contul din sesiune. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră mai întâi în cont." }, { status: 401 });
  if (!stripeOn()) return Response.json({ error: "Plata nu e pornită încă." }, { status: 503 });
  try {
    const email = s.email.toLowerCase();
    const u = await findUser(email).catch(() => null);
    const { url } = await checkout(email, new URL(request.url).origin, u?.stripe_customer ?? null);
    return Response.json({ url });
  } catch (err) {
    console.error("Plată:", err);
    return Response.json({ error: "Nu am putut deschide plata. Mai încearcă." }, { status: 500 });
  }
}

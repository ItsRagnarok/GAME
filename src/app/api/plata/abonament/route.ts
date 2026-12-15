import { session } from "@/lib/auth";
import { findUser } from "@/lib/conturi";
import { portal, stripeOn } from "@/lib/stripe";

/** Pagina Stripe unde omul își vede plățile, schimbă cardul sau oprește abonamentul. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s || !stripeOn()) return Response.json({ error: "Nu ai abonament aici." }, { status: 400 });
  try {
    const u = await findUser(s.email.toLowerCase());
    if (!u?.stripe_customer) return Response.json({ error: "Nu ai abonament încă." }, { status: 400 });
    const { url } = await portal(u.stripe_customer, `${new URL(request.url).origin}/setari`);
    return Response.json({ url });
  } catch (err) {
    console.error("Abonament:", err);
    return Response.json({ error: "Nu am putut deschide abonamentul. Mai încearcă." }, { status: 500 });
  }
}

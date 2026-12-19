import { sessionEmail } from "@/lib/auth";
import { memoryOn } from "@/lib/memorie";
import { stareInvitatii, ZILE_PRIETEN } from "@/lib/invita";

/** Linkul de invitație al omului și câți prieteni a adus. */
export async function GET(request: Request) {
  const email = await sessionEmail(request.headers);
  if (!email || !memoryOn()) return Response.json({ cod: null });
  try {
    return Response.json({ ...(await stareInvitatii(email.toLowerCase())), zile: ZILE_PRIETEN });
  } catch (err) {
    console.error("Invitații:", err);
    return Response.json({ cod: null });
  }
}

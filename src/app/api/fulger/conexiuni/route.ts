import { connection } from "next/server";
import { fulgerAllowed } from "@/lib/auth";
import { connStatus } from "@/lib/conexiuni";

/** Ce conexiuni sunt pornite (doar da/nu și adresa contului de serviciu Google, nicio cheie). */
export async function GET(request: Request) {
  await connection(); // se citește la fiecare cerere, nu la build: cheile se pot adăuga oricând
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  return Response.json(connStatus(), { headers: { "cache-control": "no-store" } });
}

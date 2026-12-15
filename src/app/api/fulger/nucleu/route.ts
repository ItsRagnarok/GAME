import { after } from "next/server";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { nucleu } from "@/lib/nucleu";

export const maxDuration = 120;

/** Nucleul de memorie: felul lui (verde) și ce știe din conversații (albastru), cu legăturile dintre ele. Doar citire. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  try {
    const { out, refresh } = await nucleu(await accountOf(request.headers));
    if (refresh) after(refresh);
    return Response.json(out, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Nucleu:", err);
    return Response.json({ items: [], legaturi: [], lucrez: false, error: "Nu am putut citi memoria acum." }, { status: 502 });
  }
}

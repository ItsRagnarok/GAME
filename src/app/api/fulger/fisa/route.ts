import { after } from "next/server";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { strangeFapte } from "@/lib/fapte";
import { fisa, golesteFisa, pornesteFisa, stergeRand } from "@/lib/fisa";

const nu = () => new Response("Neautorizat", { status: 401 });
const ok = async (account: string) => {
  const f = await fisa(account);
  return Response.json({ on: f.on, list: f.l.map((x) => ({ id: x.id, text: x.text, at: x.at, cerut: !!x.cerut })) }, { headers: { "cache-control": "no-store" } });
};
const face = async (request: Request, f: (account: string) => Promise<unknown>) => {
  if (!(await fulgerAllowed(request))) return nu();
  const account = await accountOf(request.headers);
  try {
    await f(account);
    return await ok(account);
  } catch (err) {
    console.error("Fișa:", err);
    return Response.json({ error: "Nu a mers acum. Mai încearcă." }, { status: 502 });
  }
};

/** Ce știe Fulger despre om (Nucleu memorie). */
export const GET = (request: Request) => face(request, async (a) => after(() => strangeFapte(a)));
/** { on }: ține minte sau nu lucruri despre om. Oprit: nici nu mai învață, nici nu mai folosește ce știe. */
export async function PATCH(request: Request) {
  const b = await request.json().catch(() => null);
  if (typeof b?.on !== "boolean") return Response.json({ error: "Lipsește ce schimb." }, { status: 400 });
  return face(request, async (a) => {
    await pornesteFisa(a, b.on);
    if (b.on) after(() => strangeFapte(a));
  });
}
/** ?id=: un rând. Fără: tot. */
export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  return face(request, (a) => (id ? stergeRand(a, id) : golesteFisa(a)));
}

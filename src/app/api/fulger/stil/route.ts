import { accountOf, fulgerAllowed } from "@/lib/auth";
import { forgetStyle, memories, memoryOn } from "@/lib/memorie";

/** Ce a prins Fulger din felul tău de a vorbi (Personalizează). */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ list: [] });
  return Response.json({ list: (await memories(await accountOf(request.headers), 30)).slice(0, 30) });
}

/** Uită tot ce a învățat despre stilul tău. */
export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  try {
    await forgetStyle(await accountOf(request.headers));
    return Response.json({ ok: true });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Nu am putut șterge acum." }, { status: 502 });
  }
}

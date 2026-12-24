import { cerereMeta, scoateDupaId } from "@/lib/instagram";
import { originOf } from "@/lib/push";

/** Meta ne anunță că omul a scos aplicația din Instagram sau cere ștergerea datelor: ștergem accesul la contul lui. */
export async function POST(request: Request) {
  const f = await request.formData().catch(() => null);
  const id = cerereMeta(String(f?.get("signed_request") ?? ""));
  if (!id) return new Response("Semnătură greșită", { status: 400 });
  await scoateDupaId(id);
  return Response.json({ url: `${originOf(request)}/confidentialitate`, confirmation_code: crypto.randomUUID().slice(0, 12) });
}

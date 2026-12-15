import { accountOf, fulgerAllowed } from "@/lib/auth";
import { cancelWakes } from "@/lib/push";
import { cleanConv, deleteConv } from "@/lib/memorie";

/** Ștergi o conversație: se duce tot ce ține de ea, și din memoria de pe server. */
export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const account = await accountOf(request.headers);
  try {
    const sters = await deleteConv(account, cleanConv(body?.conv));
    await cancelWakes(account).catch(() => {});
    return Response.json({ ok: true, sters });
  } catch (err) {
    console.error("Ștergere conversație:", err);
    return Response.json({ error: "Nu am putut șterge acum. Mai încearcă." }, { status: 502 });
  }
}

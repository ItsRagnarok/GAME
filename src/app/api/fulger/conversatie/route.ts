import { accountOf, fulgerAllowed } from "@/lib/auth";
import { cancelWakes } from "@/lib/push";
import { CONVS, cleanConv, deleteConv } from "@/lib/memorie";
import { q } from "@/lib/d1";
import { mailCaText } from "@/lib/mail-bloc";

/** Ștergi o conversație: se duce tot ce ține de ea, și din memoria de pe server. */
export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const account = await accountOf(request.headers);
  try {
    const sters = await deleteConv(account, cleanConv(body?.conv));
    // Trezirea iPhone-ului poate fi pentru altă conversație: ea vede singură dacă a ei mai există.
    await cancelWakes(account, "web").catch(() => {});
    return Response.json({ ok: true, sters });
  } catch (err) {
    console.error("Ștergere conversație:", err);
    return Response.json({ error: "Nu am putut șterge acum. Mai încearcă." }, { status: 502 });
  }
}

/** Mesajele de pe server, ca telefonul să le aducă înapoi dacă le-a pierdut (aplicație pusă din nou, alt telefon).
 *  ?mail=1: știe să arate cardul cu mailul. Aplicațiile mai vechi primesc mailul ca text. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const account = await accountOf(request.headers);
  const card = new URL(request.url).searchParams.get("mail") === "1";
  try {
    const out: Record<string, { role: string; content: string; kind: string; at: number }[]> = {};
    for (const c of CONVS) {
      const rows = await q<{ id: number; role: string; content: string; kind: string; created_at: string }>(
        "SELECT id, role, content, kind, created_at FROM messages WHERE account = ? AND conv = ? AND created_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ORDER BY id DESC LIMIT 200",
        [account, c],
        6000,
      );
      // același moment pentru întrebare și răspuns: le ținem în ordine adăugând câte o milisecundă
      out[c] = rows.reverse().map((r, i) => ({ role: r.role, content: card || r.role !== "assistant" ? r.content : mailCaText(r.content), kind: r.kind, at: Date.parse(r.created_at) + (i % 1000) / 1000 }));
    }
    return Response.json({ conv: out }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Conversații de pe server:", err);
    return Response.json({ conv: {} });
  }
}

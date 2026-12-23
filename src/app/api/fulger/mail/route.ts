import { adrese, MAX_ADRESE, paza, schimbaAdresa, scoateAdresa } from "@/lib/adrese";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { pornestePaza } from "@/lib/gmail-paza";
import { imapConnect, imapOn } from "@/lib/imap";
import { originOf } from "@/lib/push";

export const maxDuration = 60;

const MESAJ = {
  google: "Adresa asta e pe Google. Conecteaz-o mai sus, la Gmail.",
  microsoft: "Mailurile Outlook/Microsoft nu merg încă așa. Urmează.",
  parola: "Emailul sau parola nu se potrivesc. Dacă ai verificare în doi pași, folosește o parolă de aplicație.",
  server: "N-am găsit serverul de mail. Scrie-l la „Server” (de obicei mail.firma.ro).",
  date: "Scrie emailul și parola.",
  plin: `Ai ajuns la ${MAX_ADRESE} adrese. Deconectează una ca să adaugi alta.`,
} as const;

// GET, PATCH și DELETE sunt pentru aplicațiile de dinaintea meniului cu mai multe adrese (până la construcția 69), care știu una singură.
// Meniul nou folosește /api/fulger/conexiuni; legarea unei adrese de firmă (POST) e aceeași.

const prima = async (account: string) => (await adrese(account)).find((a) => a.fel === "firma");

export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!imapOn()) return Response.json({ pornit: false });
  const m = await prima(await accountOf(request.headers));
  return Response.json({ pornit: true, conectat: !!m, email: m?.email ?? null, server: m?.host ?? null, paza: m?.watch ?? false }, { headers: { "cache-control": "no-store" } });
}

/** Conectează: încercăm să intrăm cu emailul și parola; dacă merge, le păstrăm (parola criptată). */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!imapOn()) return Response.json({ ok: false, mesaj: "Nu e pornit încă." });
  const b = await request.json().catch(() => null);
  const r = await imapConnect(await accountOf(request.headers), String(b?.email ?? ""), String(b?.parola ?? ""), b?.server ? String(b.server).slice(0, 200) : undefined, Number(b?.port) || undefined);
  if (!r.ok) return Response.json({ ok: false, mesaj: MESAJ[r.err] });
  await pornestePaza(originOf(request)).catch(() => {});
  return Response.json({ ok: true, email: r.email, server: r.host });
}

export async function PATCH(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const b = await request.json().catch(() => null);
  const a = await prima(await accountOf(request.headers));
  if (a) await schimbaAdresa(a, paza(a, b?.paza === true));
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const account = await accountOf(request.headers);
  const a = await prima(account);
  if (a) await scoateAdresa(account, a.email);
  return Response.json({ ok: true });
}

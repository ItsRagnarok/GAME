import { accountOf, fulgerAllowed } from "@/lib/auth";
import { pornestePaza } from "@/lib/gmail-paza";
import { getMail, imapConnect, imapDisconnect, imapOn, imapSetWatch } from "@/lib/imap";
import { originOf } from "@/lib/push";

export const maxDuration = 60;

const MESAJ = {
  google: "Adresa asta e pe Google. Conecteaz-o mai sus, la Google.",
  microsoft: "Mailurile Outlook/Microsoft nu merg încă așa. Urmează.",
  parola: "Emailul sau parola nu se potrivesc. Dacă ai verificare în doi pași, folosește o parolă de aplicație.",
  server: "N-am găsit serverul de mail. Scrie-l la „Server” (de obicei mail.firma.ro).",
  date: "Scrie emailul și parola.",
} as const;

/** Mailul profesional al omului: e conectat? */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!imapOn()) return Response.json({ pornit: false });
  const m = await getMail(await accountOf(request.headers));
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

/** Pornește sau oprește „spune-mi când vine un mail important”. */
export async function PATCH(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const b = await request.json().catch(() => null);
  await imapSetWatch(await accountOf(request.headers), b?.paza === true);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  await imapDisconnect(await accountOf(request.headers));
  return Response.json({ ok: true });
}

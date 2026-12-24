import { accountOf, fulgerAllowed } from "@/lib/auth";
import { asiguraChogni, cleanSetari, loadChogni, PROGRAMAT_PE, saveChogni, scheduleChogni } from "@/lib/chogni";
import { cleanProfile } from "@/lib/fulger-profil";
import { memoryOn, wipedAt } from "@/lib/memorie";
import { cancelWakes, curataSub, isPushSub, originOf, type PushSub } from "@/lib/push";
import { q } from "@/lib/d1";

/** Pe un iPhone e intrat un singur cont: celelalte conturi care îl aveau nu mai trimit nimic pe el (ar citi altcineva mesajele lor). */
async function doarAlMeu(account: string, sub: PushSub) {
  if (!("apns" in sub)) return;
  await q("UPDATE settings SET value = json_set(value, '$.sub', json('null')) WHERE key = 'chogni' AND account <> ? AND json_extract(value, '$.sub.apns') = ?", [account, sub.apns]).catch((err) => console.error("Telefon mutat:", err));
}

/** Setările lui Chogni pentru contul tău. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ error: "Chogni are nevoie de baza de date." }, { status: 503 });
  const account = await accountOf(request.headers);
  // Chogni e pornit din oficiu: la prima deschidere îi programăm trezirea.
  await asiguraChogni(account, originOf(request)).catch((err) => console.error("Chogni programare:", err));
  const [s, sters] = await Promise.all([loadChogni(account), wipedAt(account)]);
  const { sub, profile, programat, ultimaSig, ultimaRulare, ...setari } = s;
  void programat;
  void ultimaSig;
  void ultimaRulare;
  return Response.json({ ...setari, profile, notificari: !!sub, sters });
}

/** Salvezi setările: le ținem minte și programăm trezirea zilnică. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ error: "Chogni are nevoie de baza de date." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const account = await accountOf(request.headers);
  const old = await loadChogni(account);
  const s = cleanSetari(body);
  const sub = isPushSub(body?.sub) ? curataSub(body.sub) : old.sub ?? null;
  try {
    await scheduleChogni(account, s, `${originOf(request)}/api/fulger/chogni/trezire`);
    // Citit din nou: cât am programat, telefonul poate și-a trimis alt abonament (sau a oprit notificările).
    const cur = await loadChogni(account);
    await saveChogni(account, { ...cur, ...s, sub: isPushSub(body?.sub) ? sub : cur.sub ?? null, profile: body?.profile ? cleanProfile(body.profile) : cur.profile, programat: true, programatPe: PROGRAMAT_PE });
    return Response.json({ ok: true, notificari: !!sub });
  } catch (err) {
    console.error("Chogni setări:", err);
    return Response.json({ error: "Nu am putut salva acum. Mai încearcă." }, { status: 502 });
  }
}

/** Aplicația își trimite singură adresa de notificări (de ex. după un update), fără să schimbe setările. */
export async function PUT(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ ok: false });
  const body = await request.json().catch(() => null);
  if (!isPushSub(body?.sub)) return Response.json({ error: "Lipsește abonamentul." }, { status: 400 });
  const account = await accountOf(request.headers);
  try {
    const old = await loadChogni(account);
    const sub = curataSub(body.sub);
    // Un browser nu ia locul telefonului: acolo sună și apelurile.
    if ("endpoint" in sub && old.sub && !("endpoint" in old.sub)) return Response.json({ ok: true });
    if (JSON.stringify(old.sub) !== JSON.stringify(sub)) await Promise.all([saveChogni(account, { ...old, sub }), doarAlMeu(account, sub)]);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Chogni abonament:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502 });
  }
}

/** Ieși din cont pe iPhone: mesajele contului nu mai vin pe telefonul ăsta. Setările rămân; la următoarea intrare telefonul își trimite din nou adresa. */
export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ ok: false });
  const body = await request.json().catch(() => null);
  const apns = typeof body?.apns === "string" ? body.apns : "";
  if (!apns) return Response.json({ error: "Lipsește telefonul." }, { status: 400 });
  const account = await accountOf(request.headers);
  try {
    const luat = await q("UPDATE settings SET value = json_set(value, '$.sub', json('null')) WHERE key = 'chogni' AND account = ? AND json_extract(value, '$.sub.apns') = ? RETURNING key", [account, apns]);
    if (luat.length) await cancelWakes(account, "iphone").catch((err) => console.error(err));
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Chogni ieșire:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502 });
  }
}

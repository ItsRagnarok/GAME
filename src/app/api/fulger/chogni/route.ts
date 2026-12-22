import { accountOf, fulgerAllowed } from "@/lib/auth";
import { asiguraChogni, cleanSetari, loadChogni, PROGRAMAT_PE, saveChogni, scheduleChogni } from "@/lib/chogni";
import { cleanProfile } from "@/lib/fulger-profil";
import { memoryOn, wipedAt } from "@/lib/memorie";
import { curataSub, isPushSub, originOf } from "@/lib/push";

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
    await saveChogni(account, { ...old, ...s, sub, profile: body?.profile ? cleanProfile(body.profile) : old.profile, programat: true, programatPe: PROGRAMAT_PE });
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
    if (JSON.stringify(old.sub) !== JSON.stringify(sub)) await saveChogni(account, { ...old, sub });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Chogni abonament:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502 });
  }
}

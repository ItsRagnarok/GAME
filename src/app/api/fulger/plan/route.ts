import { apnsOn } from "@/lib/apns";
import { fcmOn } from "@/lib/fcm";
import { accountOf, dinIPhone, fulgerAllowed } from "@/lib/auth";
import { cleanHistory } from "@/lib/fulger";
import { cleanProfile } from "@/lib/fulger-profil";
import { cleanConv } from "@/lib/memorie";
import { cancelWakes, isPushSub, MAX_UNANSWERED, originOf, pushReady, scheduleWake, vapidKeys } from "@/lib/push";

/** Cheia publică pentru abonarea la notificări și dacă serverul le poate trimite. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  return Response.json({ ready: pushReady(), key: pushReady() ? vapidKeys()!.publicKey : null, fcm: pushReady() && fcmOn(), apns: apnsOn() });
}

/**
 * Pleci din aplicație: programează când să se uite Fulger dacă îți scrie.
 * Revii: `{ cancel: true }` anulează tot ce era programat.
 */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!pushReady()) return Response.json({ error: "Notificările nu sunt pornite pe server." }, { status: 503 });
  const body = await request.json().catch(() => null);
  try {
    const account = await accountOf(request.headers);
    // Site-ul deschis doar ca să citești nu oprește mesajul pregătit pentru iPhone (dacă scrii, trezirea vede singură).
    await cancelWakes(account, dinIPhone(request.headers) ? "iphone" : "web");
    if (body?.cancel) return Response.json({ ok: true });

    const history = cleanHistory(body?.history).slice(-40);
    const unanswered = Math.max(0, Math.min(MAX_UNANSWERED, Number(body?.unanswered) || 0));
    const lastUserAt = Number(body?.lastUserAt) || Date.now();
    const delaySec = Number(body?.delaySec);
    if (!isPushSub(body?.sub) || !history.length || !Number.isFinite(delaySec) || unanswered >= MAX_UNANSWERED) {
      return Response.json({ error: "Nimic de programat." }, { status: 400 });
    }
    const id = await scheduleWake(
      `${originOf(request)}/api/fulger/trezire`,
      { sub: body.sub, history, lastUserAt, unanswered, profile: cleanProfile(body?.profile), account, conv: cleanConv(body?.conv) },
      delaySec,
    );
    return Response.json({ ok: true, id });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Nu am putut programa." }, { status: 502 });
  }
}

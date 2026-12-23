import { acordRetras } from "@/lib/acord";
import { decideNudge, type NudgeDecision } from "@/lib/fulger";
import { accountsOn, findUser } from "@/lib/conturi";
import { limbaCont, pentruModel } from "@/lib/limba";
import { cuScop } from "@/lib/consum";
import { stareBuget } from "@/lib/buget";
import { cleanProfile } from "@/lib/fulger-profil";
import { cleanConv, memories, memoryText } from "@/lib/memorie";
import { contextTacere, salveazaTacere } from "@/lib/tacere";
import { notaTacere } from "@/lib/tacere-reguli";
import { isPushSub, MAX_AWAY_MS, MAX_UNANSWERED, MAX_WAKES, originOf, scheduleWake, sendPush, verifyQstash, type WakePlan } from "@/lib/push";

export const maxDuration = 60;

/**
 * Chemat de QStash când a venit momentul: Fulger decide dacă îți scrie.
 * Dacă da, primești notificare; apoi își programează singur următoarea trezire.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });

  let plan: WakePlan;
  try {
    plan = JSON.parse(raw);
  } catch {
    return new Response("ok");
  }
  if (!isPushSub(plan.sub) || !Array.isArray(plan.history) || !plan.history.length) return new Response("ok");

  if ((await stareBuget(plan.account ?? "eu")).peste) return new Response("ok");
  if (await acordRetras(plan.account ?? "eu")) return new Response("fără acord");
  // Contul s-a șters între timp: conversația din plan nu mai pleacă nicăieri.
  if (plan.account && plan.account !== "eu" && accountsOn() && !(await findUser(plan.account))) return new Response("fără cont");
  const now = Date.now();
  const profile = plan.profile ? cleanProfile(plan.profile) : undefined;
  const conv = cleanConv(plan.conv);
  const cine = plan.account ?? "eu";
  const minute = (now - plan.lastUserAt) / 60000;
  const ctx = await contextTacere(cine, conv, plan.history, { at: now, dinainte: false, faraRaspuns: plan.unanswered, minute });
  let d: NudgeDecision;
  if (ctx.asteapta) d = { scrie: false, mesaj: "", motiv: ctx.asteapta.motiv, revino_peste_minute: ctx.asteapta.minute };
  else {
    const memory = [profile?.invata === false ? "" : memoryText(await memories(cine)), pentruModel(await limbaCont(cine))].filter(Boolean).join("\n\n");
    d = await cuScop(cine, "Îți scrie singur", () => decideNudge(ctx.istoric, notaTacere({ at: now, minute, singur: ctx.singur, mementouri: ctx.mementouri }), profile, memory));
  }
  const origin = originOf(request);

  let next: WakePlan = { ...plan, wakes: (plan.wakes ?? 0) + 1 };
  if (d.scrie) {
    const alive = await sendPush(plan.sub, { title: "Fulger", body: d.mesaj, at: now, conv }, origin);
    await salveazaTacere(cine, conv, d.mesaj, new Date(now)).catch((err) => console.error(err));
    if (!alive) return new Response("ok"); // telefonul nu mai primește notificări
    next = { ...next, history: [...plan.history, { role: "assistant", content: d.mesaj }], unanswered: plan.unanswered + 1 };
  }
  const keepGoing = next.unanswered < MAX_UNANSWERED && (next.wakes ?? 0) < MAX_WAKES && now - plan.lastUserAt < MAX_AWAY_MS;
  if (keepGoing) await scheduleWake(`${origin}/api/fulger/trezire`, next, d.revino_peste_minute * 60);
  return new Response("ok");
}

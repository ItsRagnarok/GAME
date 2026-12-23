import { acordRetras } from "@/lib/acord";
import { TimpDepasit } from "@/lib/apns";
import { decideNudge, type NudgeDecision } from "@/lib/fulger";
import { loadChogni } from "@/lib/chogni";
import { accountsOn, findUser } from "@/lib/conturi";
import { limbaCont, pentruModel } from "@/lib/limba";
import { cuScop } from "@/lib/consum";
import { stareBuget } from "@/lib/buget";
import { cleanProfile } from "@/lib/fulger-profil";
import { cleanConv, memories, memoryText } from "@/lib/memorie";
import { aRevenit, contextTacere, salveazaTacere } from "@/lib/tacere";
import { notaTacere } from "@/lib/tacere-reguli";
import { cuMailuriSpuse } from "@/lib/trimite-mail";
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
  const cine = plan.account ?? "eu";
  // A oprit între timp „Când taci” (sau tot Chogni): lanțul se oprește.
  const s = await loadChogni(cine).catch(() => null);
  if (s && (!s.on || !s.tacere)) return new Response("oprit");
  // A ieșit din cont pe iPhone (sau a intrat acolo alt cont): mesajul ar ajunge la cine ține acum telefonul.
  if ("apns" in plan.sub && s && !s.sub) return new Response("fără telefon");
  // iPhone-ul poate și-a schimbat adresa de notificări de când s-a programat trezirea.
  const sub = "apns" in plan.sub && s?.sub && "apns" in s.sub ? s.sub : plan.sub;
  // A scris după ce s-a programat (de pe alt telefon, de pe site): planul e vechi.
  const revenit = () => (plan.programat ? aRevenit(cine, plan.programat) : Promise.resolve(false));
  if (await revenit()) return new Response("a revenit");
  if (plan.retrimite) {
    const { mesaj, at } = plan.retrimite;
    await sendPush(sub, { title: "Fulger", body: mesaj, at, conv: cleanConv(plan.conv) }, originOf(request));
    return new Response("retrimis");
  }
  const now = Date.now();
  const profile = plan.profile ? cleanProfile(plan.profile) : undefined;
  const conv = cleanConv(plan.conv);
  const ctx = await contextTacere(cine, conv, plan.history, { at: now, faraRaspuns: plan.unanswered, minute: (now - plan.lastUserAt) / 60000 });
  if (ctx.goala) return new Response("conversație ștearsă");
  let d: NudgeDecision;
  if (ctx.asteapta) d = { scrie: false, mesaj: "", motiv: ctx.asteapta.motiv, revino_peste_minute: ctx.asteapta.minute };
  else {
    const memory = [profile?.invata === false ? "" : memoryText(await memories(cine)), pentruModel(await limbaCont(cine))].filter(Boolean).join("\n\n");
    const istoric = await cuMailuriSpuse(cine, ctx.istoric);
    d = await cuScop(cine, "Îți scrie singur", () => decideNudge(istoric, notaTacere({ at: now, minute: ctx.minute, singur: ctx.singur, mementouri: ctx.mementouri }), profile, memory));
  }
  const origin = originOf(request);

  let next: WakePlan = { ...plan, wakes: (plan.wakes ?? 0) + 1 };
  if (d.scrie) {
    if (await revenit()) return new Response("a revenit");
    // Întâi în chat, apoi notificarea: cine o atinge îl găsește deja acolo. Dacă baza nu răspunde, QStash încearcă din nou (încă n-a plecat nimic).
    // Dacă între timp i-a scris altcineva (Chogni, o trezire dublă), rămâne al lui și ne uităm iar peste trei ore și ceva.
    if (!(await salveazaTacere(cine, conv, d.mesaj, new Date(now), ctx.ultimulOm))) d = { ...d, scrie: false, revino_peste_minute: 200 };
  }
  if (d.scrie) {
    const anunta = () => sendPush(sub, { title: "Fulger", body: d.mesaj, at: now, conv }, origin);
    // Apple n-a răspuns la timp, dar primise mesajul: a ajuns.
    const poateAjuns = (err: unknown) => {
      console.error("Tăcere push:", err);
      if (err instanceof TimpDepasit && err.conectat) return true;
      throw err;
    };
    const alive = await anunta()
      .catch(poateAjuns)
      .catch(() => new Promise((r) => setTimeout(r, 1500)).then(anunta).catch(poateAjuns))
      .catch(async () => {
        // Mesajul e deja în chat: peste un minut pleacă doar notificarea.
        await scheduleWake(`${origin}/api/fulger/trezire`, { ...plan, history: plan.history.slice(-1), retrimite: { mesaj: d.mesaj, at: now } }, 60);
        return true;
      });
    if (!alive) return new Response("ok"); // telefonul nu mai primește notificări
    next = { ...next, history: [...plan.history, { role: "assistant", content: d.mesaj }], unanswered: plan.unanswered + 1 };
  }
  const keepGoing = next.unanswered < MAX_UNANSWERED && (next.wakes ?? 0) < MAX_WAKES && now - plan.lastUserAt < MAX_AWAY_MS;
  if (keepGoing) await scheduleWake(`${origin}/api/fulger/trezire`, next, d.revino_peste_minute * 60);
  return new Response("ok");
}

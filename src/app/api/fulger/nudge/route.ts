import { acordRetras } from "@/lib/acord";
import { accesInchis } from "@/lib/abonament";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { limbaCont, pentruModel } from "@/lib/limba";
import { stareBuget } from "@/lib/buget";
import { cuScop } from "@/lib/consum";
import { cleanHistory, decideNudge, explain } from "@/lib/fulger";
import { cleanProfile } from "@/lib/fulger-profil";
import { cleanConv, memories, memoryText } from "@/lib/memorie";
import { contextTacere, salveazaTacere, scoatePregatit } from "@/lib/tacere";
import { notaTacere } from "@/lib/tacere-reguli";
import { demoAl } from "@/lib/demo";

export const maxDuration = 60;

/** Omul n-a mai scris: întâi regulile (rar, nu unul după altul), apoi Fulger decide dacă are ce să-i scrie și când se mai uită. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const inchis = await accesInchis(request);
  if (inchis) return inchis;
  const account = await accountOf(request.headers);
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history);
  if (!history.length) return Response.json({ error: "Nu există încă o conversație." }, { status: 400 });
  const minutesAway = Math.max(0, Number(body?.minutesAway) || 0);
  const unanswered = Math.max(0, Math.min(10, Number(body?.unanswered) || 0));
  // Aplicația nativă gândește dinainte: „at” = momentul pentru care decide (cel mult 7 zile înainte).
  const at = Number(body?.at);
  const when = at > Date.now() && at < Date.now() + 7 * 86_400_000 ? new Date(at) : new Date();
  try {
    // În demo nu scrie singur (costă și nu face parte din tur).
    if (await demoAl(request)) return Response.json({ scrie: false, mesaj: "", motiv: "Demo.", revino_peste_minute: 720 });
    // Peste bugetul lunii: nu mai scrie singur (ar consuma mai departe).
    if ((await stareBuget(account)).peste) return Response.json({ scrie: false, mesaj: "", motiv: "Bugetul lunii e consumat.", revino_peste_minute: 720 });
    if (await acordRetras(account)) return Response.json({ scrie: false, mesaj: "", motiv: "Fără acord.", revino_peste_minute: 720 });
    const conv = cleanConv(body?.conv);
    const dinainte = when.getTime() === at;
    const ctx = await contextTacere(account, conv, history, { at: when.getTime(), dinainte, faraRaspuns: unanswered, minute: minutesAway });
    if (ctx.asteapta) return Response.json({ scrie: false, mesaj: "", motiv: ctx.asteapta.motiv, revino_peste_minute: ctx.asteapta.minute });
    const profile = cleanProfile(body?.profile);
    const mem = [profile.invata ? memoryText(await memories(account)) : "", pentruModel(await limbaCont(account))].filter(Boolean).join("\n\n");
    const nota = notaTacere({ at: when.getTime(), minute: minutesAway, singur: ctx.singur, mementouri: ctx.mementouri });
    const d = await cuScop(account, "Îți scrie singur", () => decideNudge(ctx.istoric, nota, profile, mem, dinainte), { minute_fara_raspuns: Math.round(minutesAway), mesaje_trimise_modelului: history.length });
    await (d.scrie ? salveazaTacere(account, conv, d.mesaj, when) : scoatePregatit(account, conv, when)).catch((err) => console.error(err));
    return Response.json(d);
  } catch (err) {
    console.error(err);
    return Response.json({ error: explain(err) }, { status: 502 });
  }
}

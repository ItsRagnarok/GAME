import { maxRaspuns } from "@/lib/mail-bloc";
import { acordRetras } from "@/lib/acord";
import { accesInchis } from "@/lib/abonament";
import { accountOf, dinIPhone, fulgerAllowed } from "@/lib/auth";
import { loadChogni } from "@/lib/chogni";
import { limbaCont, pentruModel } from "@/lib/limba";
import { stareBuget } from "@/lib/buget";
import { cuScop } from "@/lib/consum";
import { cleanHistory, decideNudge, explain } from "@/lib/fulger";
import { cleanProfile } from "@/lib/fulger-profil";
import { cleanConv, memories, memoryText } from "@/lib/memorie";
import { cancelWakes, originOf, pushReady, scheduleWake } from "@/lib/push";
import { contextTacere, salveazaTacere, scoatePregatite } from "@/lib/tacere";
import { inLimba, notaTacere } from "@/lib/tacere-reguli";
import { cuMailuriSpuse } from "@/lib/trimite-mail";
import { demoAl } from "@/lib/demo";

export const maxDuration = 60;

const ZILE_7 = 7 * 86_400_000;
/** Primul pas e „după 2, 10 sau 60 de minute”; ce vine mai târziu e deja pe server, în lanțul de treziri. */
const PRIMUL_PAS = 65 * 60_000;

/** Omul n-a mai scris: întâi regulile (rar, nu unul după altul), apoi Fulger decide dacă are ce să-i scrie și când se mai uită. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const inchis = await accesInchis(request);
  if (inchis) return inchis;
  const account = await accountOf(request.headers);
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history);
  if (!history.length) return Response.json({ error: "Nu există încă o conversație." }, { status: 400 });
  const unanswered = Math.max(0, Math.min(10, Number(body?.unanswered) || 0));
  // Aplicația nativă gândește dinainte: „at” = momentul pentru care decide (cel mult 7 zile înainte).
  const at = Number(body?.at);
  const acum = Date.now();
  const dinainte = at > acum;
  const when = new Date(dinainte ? at : acum);
  // Aplicațiile deja instalate întreabă uneori pentru un moment care a trecut, cu minutele socotite până la el:
  // fără diferență, ar părea că omul a scris mai târziu decât a scris și i-am mai trimite un mesaj în aceeași tăcere.
  const minutesAway = Math.max(0, Number(body?.minutesAway) || 0) + (at > 0 && !dinainte ? (acum - at) / 60_000 : 0);
  try {
    const limba = await limbaCont(account);
    const asteapta = (motiv: string, minute: number) => Response.json({ scrie: false, mesaj: "", motiv: inLimba(motiv, limba), revino_peste_minute: minute });
    // În demo nu scrie singur (costă și nu face parte din tur).
    if (await demoAl(request)) return asteapta("Demo.", 720);
    if (at >= acum + ZILE_7) return asteapta("Îți scrie doar dacă are un motiv bun.", 2880);
    // iPhone-ul primește notificări de la server, așa că nu se mai hotărăște dinainte: serverul se trezește chiar la ora aia
    // și se uită ce s-a întâmplat între timp (a scris Chogni, ai revenit de pe site…). Un mesaj pus dinainte în telefon nu mai putea fi oprit.
    const sub = dinainte && dinIPhone(request.headers) && pushReady() ? (await loadChogni(account)).sub : null;
    const peServer = sub && "apns" in sub ? sub : null;
    // Telefonul se gândește de la capăt: ce pregătise dinainte nu mai e valabil, orice ar hotărî acum. Doar când chiar el pregătește:
    // site-ul sau iPhone-ul deschis nu șterg mesajul a cărui notificare e deja pusă în telefonul Android.
    if (dinainte && !unanswered && !peServer) await scoatePregatite(account).catch((err) => console.error(err));
    // Peste bugetul lunii: nu mai scrie singur (ar consuma mai departe).
    if ((await stareBuget(account)).peste) return asteapta("Bugetul lunii e consumat.", 720);
    if (await acordRetras(account)) return asteapta("Fără acord.", 720);
    const conv = cleanConv(body?.conv);
    const profile = cleanProfile(body?.profile);

    if (peServer) {
      if (!unanswered && at - acum <= PRIMUL_PAS) {
        await cancelWakes(account, "iphone");
        await scheduleWake(
          `${originOf(request)}/api/fulger/trezire`,
          { sub: peServer, history: history.slice(-40).map((t) => ({ role: t.role, content: t.content.slice(0, t.content.includes("<mail") ? maxRaspuns(t.content) : 4000) })), lastUserAt: at - minutesAway * 60_000, unanswered: 0, profile, account, conv },
          (at - acum) / 1000,
        );
      }
      return asteapta("Îți scrie doar dacă are un motiv bun.", 2880);
    }

    const ctx = await contextTacere(account, conv, history, { at: when.getTime(), faraRaspuns: unanswered, minute: minutesAway });
    if (ctx.asteapta) return asteapta(ctx.asteapta.motiv, ctx.asteapta.minute);
    const mem = [profile.invata ? memoryText(await memories(account)) : "", pentruModel(limba)].filter(Boolean).join("\n\n");
    const istoric = await cuMailuriSpuse(account, ctx.istoric);
    const nota = notaTacere({ at: when.getTime(), minute: ctx.minute, singur: ctx.singur, mementouri: ctx.mementouri });
    const d = await cuScop(account, "Îți scrie singur", () => decideNudge(istoric, nota, profile, mem, dinainte), { minute_fara_raspuns: Math.round(ctx.minute), mesaje_trimise_modelului: history.length });
    if (d.scrie && !(await salveazaTacere(account, conv, d.mesaj, when, ctx.ultimulOm, { la: acum, ultimul: history.findLast((t) => t.role === "user")?.content ?? "" }))) return asteapta("Ți-a scris de curând.", 200);
    return Response.json(d);
  } catch (err) {
    console.error(err);
    return Response.json({ error: explain(err) }, { status: 502 });
  }
}

import { after } from "next/server";
import { ENGLEZA_APEL, VOCE_EN, limbaCont } from "@/lib/limba";
import { accountOf, refuzFulger, sessionEmail } from "@/lib/auth";
import { refuzAcord } from "@/lib/acord";
import { accesInchis } from "@/lib/abonament";
import { isPro } from "@/lib/conturi";
import { ApelError, LLM_APEL, callPrompt, callTools, callToken, greeting, idApel } from "@/lib/apel";
import { toolCtx } from "@/lib/conexiuni";
import { originOf } from "@/lib/push";
import { cleanHistory } from "@/lib/fulger";
import { cleanProfile } from "@/lib/fulger-profil";
import { fisaText } from "@/lib/fisa";
import { memories, memoryText } from "@/lib/memorie";
import { preturiPentru } from "@/lib/preturi-cont";
import { noteazaEveniment } from "@/lib/consum";
import { daApelDemo, demoAl, iaApelDemo, promptDemo } from "@/lib/demo";
import { APELURI_PE_ZI, apeluriAzi, mesajBuget, mesajMinute, secundeRamase, stareBuget } from "@/lib/buget";
import { noteazaScris } from "@/lib/tacere";
import { cleanAici, setariOm } from "@/lib/setari-om";
import { cuMailuriSpuse } from "@/lib/trimite-mail";

export const maxDuration = 30;

/** Ce spune vocea: „Chogni” se citește „Cogni”. */
const rosteste = (t: string) => t.replace(/Chogni/gi, "Cogni");

/** Pornește un apel vocal: biletul ElevenLabs plus ce trebuie să știe Fulger (ora, profilul, chatul). */
export async function POST(request: Request) {
  const refuz = await refuzFulger(request, true);
  if (refuz) return refuz;
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history);
  const acord = accountOf(request.headers).then((a) => refuzAcord(a, "error"));
  // Demo-ul gratuit: două apeluri scurte (îl suni tu, te sună Chogni), cu test de auz la început.
  const demo = await demoAl(request);
  const nu = demo ? await acord : null;
  if (nu) return nu;
  if (demo && !(await iaApelDemo(demo.email)))
    return Response.json(
      {
        // în engleză direct de aici: aplicațiile deja instalate nu au textul ăsta în dicționar
        error:
          (await limbaCont(demo.email)) === "en"
            ? "You've used the demo calls. With a subscription you get call minutes every month."
            : "Ai folosit apelurile din demo. Cu abonament ai minute de apel în fiecare lună.",
      },
      { status: 402 },
    );
  try {
    const account = await accountOf(request.headers);
    // Totul deodată, ca apelul să pornească repede.
    const proP = sessionEmail(request.headers).then(isPro);
    const eu = account === "eu";
    const [{ token }, known, ctx, pro, b, azi, min, preturi, inchis, faraAcord, istoric, stie] = await Promise.all([
      callToken(),
      // Personalizează › „Învață cum vorbești” oprit: nici la telefon nu folosește stilul învățat (ca în chat).
      cleanProfile(body?.profile).invata ? memories(account) : [],
      toolCtx(account, "main", originOf(request)),
      proP,
      eu ? null : proP.then((p) => stareBuget(account, p)),
      eu ? 0 : apeluriAzi(account),
      // Minutele de apel ale lunii (demo-ul are apelurile lui, scurte).
      eu || demo ? { ramas: Infinity, deschis: false, revine: 0 } : proP.then((p) => secundeRamase(account, p)),
      preturiPentru(request.headers),
      accesInchis(request, true),
      acord,
      cuMailuriSpuse(account, history),
      demo ? "" : fisaText(account),
    ]);
    if (inchis ?? faraAcord) return (inchis ?? faraAcord)!;
    const ramas = min.ramas;
    // Fulger: 5 apeluri pe zi; Pro oricâte. Toți au minutele lunii; proprietarul fără limită. Peste bugetul lunii, nici apeluri.
    if (!eu && b) {
      if (b.peste) return Response.json({ error: mesajBuget(b) }, { status: 429 });
      if (!demo && ramas < 20) return Response.json({ error: mesajMinute(pro, min.revine) }, { status: 429 });
      if (!demo && min.deschis) return Response.json({ error: "Vorbești deja cu Fulger în alt apel. Închide-l și sună din nou." }, { status: 429 });
      if (!pro && azi >= APELURI_PE_ZI.fulger)
        return Response.json({ error: `Ai vorbit azi de ${APELURI_PE_ZI.fulger} ori cu Fulger la telefon. Cu Fulger Pro poți suna de oricâte ori pe zi; altfel, de mâine poți iar.` }, { status: 429 });
    }
    // Vorbiți acum: mesajul de după tăcere pregătit înainte de apel nu mai e la zi.
    if (!demo) after(() => noteazaScris(account));
    after(() => noteazaEveniment(account, pro ? "Apel vocal Pro" : "Apel vocal", `elevenlabs · ${pro ? LLM_APEL.pro : LLM_APEL.fulger}`, {
      pornit_de: typeof body?.motiv === "string" && body.motiv.trim() ? "Fulger" : "om",
      mesaje_istoric: history.length,
    }));
    const motiv = typeof body?.motiv === "string" ? body.motiv.trim() : "";
    if (demo) {
      const d = promptDemo(body?.demo === "chogni" ? "chogni" : "om", motiv);
      return Response.json({
        token,
        llm: LLM_APEL.fulger,
        prompt: `${callPrompt(istoric, cleanProfile(body?.profile), memoryText(known), new Date(), callTools(ctx), false, preturi)}\n\n${d.prompt}`,
        firstMessage: rosteste(d.firstMessage),
      });
    }
    // Contul în engleză: apelul e doar în engleză, cu vocea englezească.
    const limba = await limbaCont(account);
    const en = limba === "en";
    // Setările lui, întregi: la telefon nu știm dinainte ce întreabă.
    const setarile = await setariOm(account, { pro, limba, profile: cleanProfile(body?.profile), gmail: ctx.gmail, calendar: ctx.calendar, adrese: ctx.adrese, aici: cleanAici(body?.aici), tot: true });
    const prompt = callPrompt(istoric, cleanProfile(body?.profile), [memoryText(known), stie].filter(Boolean).join("\n\n"), new Date(), callTools(ctx), pro, preturi) + rosteste(setarile);
    return Response.json({
      token,
      llm: pro ? LLM_APEL.pro : LLM_APEL.fulger,
      prompt: en ? `${prompt}\n\n${ENGLEZA_APEL}` : prompt,
      // te-a sunat el: începe direct cu motivul
      firstMessage: rosteste(motiv ? `${en ? "Hey, it's me." : "Salut, eu sunt."} ${motiv.slice(0, 200)}` : greeting(history, new Date(), limba)),
      limba,
      ...(en ? { voce: VOCE_EN } : {}),
      // Apelul e legat de cont (o amprentă, nu emailul), ca să numărăm minutele; se închide singur când se termină.
      userId: idApel(account),
      ...(Number.isFinite(ramas) ? { secunde: Math.floor(ramas) } : {}),
    });
  } catch (err) {
    console.error(err);
    if (demo) await daApelDemo(demo.email);
    const status = err instanceof ApelError ? err.status : 502;
    const error = err instanceof Error ? err.message : "Nu pot porni apelul acum.";
    return Response.json({ error }, { status });
  }
}

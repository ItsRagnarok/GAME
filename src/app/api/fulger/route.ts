import { after } from "next/server";
import { limbaCont, pentruModel } from "@/lib/limba";
import { cuScop } from "@/lib/consum";
import { accountOf, refuzFulger, sessionEmail } from "@/lib/auth";
import { acordRetras, refuzAcord } from "@/lib/acord";
import { accesInchis } from "@/lib/abonament";
import { isPro } from "@/lib/conturi";
import { preturiPentru } from "@/lib/preturi-cont";
import { alegeMare, areRapid, cleanHistory, cuDispecer, explain, learnFromChat, streamReply } from "@/lib/fulger";
import { cleanConv, memoryText, saveExchange, stilPentruChat, tineStil, updateMemories } from "@/lib/memorie";
import { fisa, fisaPentruChat, invataFisa, tineCald } from "@/lib/fisa";
import { noteazaScris } from "@/lib/tacere";
import { noteazaCald } from "@/lib/cald";
import { cleanProfile } from "@/lib/fulger-profil";
import { toolCtx } from "@/lib/conexiuni";
import { originOf } from "@/lib/push";
import { daInapoiPoze, iaPoze, limitaPoze } from "@/lib/poze";
import { mesajBuget, stareBuget } from "@/lib/buget";
import { instaPermis, notaInsta } from "@/lib/instagram";
import { notaMailuri } from "@/lib/trimite-mail";
import { asiguraChogni } from "@/lib/chogni";
import { cleanAici, despreSetari, setariOm } from "@/lib/setari-om";
import { pregatesteNucleu } from "@/lib/nucleu";
import { daMesajDemo, demoAl, iaMesajDemo } from "@/lib/demo";
import { eVarianta, felulChatului, pornit, variantaAleasa } from "@/lib/variante";

export const maxDuration = 120;

/** Aplicațiile de până la construcția 69 nu știu să arate cardul cu mailul: ar vedea blocul scris cu etichete. */
const FARA_CARD_MAIL = `\n\n(Tot notă de sistem. Aplicația lui e mai veche și nu poate arăta cardul de mail: dacă îți cere un mail, scrii textul simplu, fără blocul <mail>, și îi spui scurt că îl poate copia, iar ca să-l trimită direct din Fulger are nevoie de aplicația la zi sau de site, fulger.app.)`;

/** Răspunsul lui Fulger, ca text simplu trimis pe bucăți, imediat ce apare. */
export async function POST(request: Request) {
  const refuz = await refuzFulger(request);
  if (refuz) return refuz;
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history, true);
  if (!history.length || history.at(-1)!.role !== "user") return new Response("Scrie un mesaj.", { status: 400 });
  const fast = body?.fast !== false;
  const profile = cleanProfile(body?.profile);
  const account = await accountOf(request.headers);
  const conv = cleanConv(body?.conv);
  // Întrebat odată cu restul, ca răspunsul să nu întârzie.
  const acord = refuzAcord(account);
  // Demo-ul gratuit: 3 mesaje, numărate aici. Fără poze.
  const demo = await demoAl(request);
  if (demo) {
    const nu = await acord;
    if (nu) return nu;
    if (history.at(-1)!.images?.length) return new Response("În demo nu poți trimite poze. Cu abonament poți.", { status: 402 });
    if (!(await iaMesajDemo(demo.email))) return new Response("DEMO_GATA", { status: 402 });
  }
  // Fără așteptare, ca răspunsul să nu întârzie: cât i se răspunde, nu-i mai scrie și singur.
  if (!demo) void noteazaScris(account);
  // Aplicațiile noi trimit mereu cheia: au alegerea pe ecran și „Consumul tău” în Setări (în demo, nu).
  const ecran = !demo && !!body && typeof body === "object" && "varianta" in body;
  const cardMail = body?.mail === 1;
  // Personalizează › „Învață cum vorbești” oprit: nu folosește și nu învață stilul.
  const [stil, pro, ctx, preturi, inchis, faraAcord, porn, aleasa, mailuri, stie] = await Promise.all([
    profile.invata ? stilPentruChat(account) : Promise.resolve({ toate: [], fix: [], noi: [], id: [] }),
    sessionEmail(request.headers).then(isPro),
    toolCtx(account, conv, originOf(request)),
    preturiPentru(request.headers),
    accesInchis(request),
    acord,
    pornit(),
    // Aplicațiile noi trimit ce e ales pe ecran. Cele vechi n-au de unde alege: ce e ales pe cont, altfel Pro V3.2, ca până acum.
    eVarianta(body?.varianta) ? body.varianta : variantaAleasa(account, ecran ? "pro" : "v32"),
    // Dacă a scris mailuri în conversația asta: au plecat sau nu. (Fără răspuns de la baza de date, răspunde fără să știe.)
    notaMailuri(account, conv, history).catch((err) => (console.error("Nota despre mailuri:", err), "")),
    // Ce știe despre viața lui (în demo, nimic).
    demo ? Promise.resolve({ on: false, text: "", nota: "", id: [] as string[] }) : fisaPentruChat(account),
  ]);
  // Postările de Instagram: doar aplicațiile care știu cardul, și doar când vine vorba de ele.
  const insta = body?.insta === 1 && !demo && instaPermis(account, pro) ? await notaInsta(account, history).catch((err) => (console.error("Nota Instagram:", err), "")) : "";
  const { fel, varianta } = felulChatului(account, pro, aleasa, porn);
  if (inchis ?? faraAcord) return (inchis ?? faraAcord)!;
  const known = stil.toate;
  const limba = await limbaCont(account);
  // Setările lui, ca să știe ce să-i răspundă dacă întreabă (în demo nu sunt ale lui încă).
  const setari = demo ? null : setariOm(account, { pro, limba, profile, gmail: ctx.gmail, calendar: ctx.calendar, adrese: ctx.adrese, aici: cleanAici(body?.aici), tot: despreSetari(history) });
  // Bugetul lunar (invizibil până ajungi la el): sumele sunt în buget.ts; proprietarul fără limită.
  const buget = await stareBuget(account, pro);
  if (buget.peste) return new Response(mesajBuget(buget), { status: 429 });
  // A revenit după 5–60 de minute: probabil va mai face așa, deci partea lui stă în cache o oră (altfel s-ar plăti din nou de fiecare dată),
  // până la prima pauză mai lungă de o oră.
  const pauza = Date.now() - buget.ultim;
  const oOra = pauza < 60 * 60_000 && (pauza > 5 * 60_000 || buget.ultimOra);
  // Pozele: Fulger 5 pe zi, Fulger Pro 30 pe zi (proprietarul fără limită).
  const images = history.at(-1)!.images ?? [];
  if (images.length && account !== "eu" && !(await iaPoze(account, images.length, pro).catch(() => false))) {
    const lim = limitaPoze(pro);
    return new Response(
      pro
        ? `Ai trimis azi toate cele ${lim} poze. De la miezul nopții poți trimite iar.`
        : `Ai trimis azi toate cele ${lim} poze. Cu Fulger Pro poți trimite ${limitaPoze(true)} pe zi, altfel de la miezul nopții poți iar.`,
      { status: 429 },
    );
  }
  const said = (t: { content: string; images?: string[] }) =>
    t.images?.length ? `[a trimis ${t.images.length === 1 ? "o poză" : `${t.images.length} poze`}]${t.content.trim() ? ` ${t.content}` : ""}` : t.content;
  // Mesajele trimise la rând cât i se răspundea vin împreună, ca un singur mesaj; aici e fiecare separat, așa cum rămâne în conversație.
  const laRand: string[] = Array.isArray(body?.mesaje)
    ? (body.mesaje as unknown[]).slice(0, 20).flatMap((x) => {
        const m = x as { content?: unknown; poze?: unknown } | null;
        const content = typeof m?.content === "string" ? m.content.slice(0, 8000) : "";
        const poze = Math.min(4, Math.max(0, Math.floor(Number(m?.poze) || 0)));
        return content.trim() || poze ? [said({ content, images: Array.from({ length: poze }, () => "") })] : [];
      })
    : [];
  const alLui = laRand.length > 1 ? laRand : [said(history.at(-1)!)];
  let reply = "";
  // Când a plecat cererea către model și ce a zis cache-ul despre partea comună tuturor (null: n-a răspuns din ea).
  let t0 = 0;
  let comun: { scris: boolean; speed: string } | null = null;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        // Mesajele simple le ia modelul mic, restul cel obișnuit: la Fulger cel nou și, ca test, pe contul de admin.
        const ruta = !pro && (cuDispecer(fel) || account === "eu");
        const mic = ruta && !(await cuScop(account, "Alege modelul", () => alegeMare(history)));
        const setarile = (await setari) ?? "";
        t0 = Date.now();
        await cuScop(account, pro ? "Chat Pro" : "Chat", async () => {
          for await (const text of streamReply(history, fast, profile, [memoryText(stil.fix), stie.text, preturi, pentruModel(limba)].filter(Boolean).join("\n\n"), fel, ctx, mic, (u) => controller.enqueue(encoder.encode(`\u0001${u}\u0001`)), { stilNou: stil.noi, oOra, varianta, ecran, nota: mailuri + (ctx.gmail && !cardMail ? FARA_CARD_MAIL : "") + insta + stie.nota + setarile, laCache: (x) => (comun = x) })) {
            reply += text;
            controller.enqueue(encoder.encode(text));
          }
        }, {
          conv,
          poze: images.length,
          mesaje_in_conversatie: Array.isArray(body?.history) ? body.history.length : 0,
          mesaje_trimise_modelului: history.length,
          invata: !!profile.invata,
          stil_invatat: known.length,
          conexiuni: Object.entries(ctx ?? {}).filter(([, v]) => v === true).map(([k]) => k),
          ...(ruta ? { ruta: mic ? "mic" : "mare" } : {}),
          // Din ea se împarte consumul pe Pro și Pro V3.2 (consum-om.ts).
          ...(varianta ? { varianta } : {}),
          ...(oOra ? { cache_ora: true } : {}),
        });
      } catch (err) {
        comun = null;
        console.error(err);
        // Marcaj pe care clientul îl recunoaște ca eroare.
        controller.enqueue(encoder.encode(`\u0000${explain(err)}`));
        if (demo && !reply) await daMesajDemo(demo.email);
        if (images.length && !reply && account !== "eu") await daInapoiPoze(account, images.length);
      }
      controller.close();
    },
  });
  // După răspuns: ține minte ce e acum în cache (partea comună, de ținut pregătită, și rândurile de stil ale omului).
  after(async () => {
    const c = comun as { scris: boolean; speed: string } | null;
    await Promise.all([
      c && (!areRapid(fel) || c.speed === "fast")
        ? noteazaCald({ fel, gmail: ctx.gmail, calendar: ctx.calendar }, c.scris, t0, originOf(request)).catch((err) => console.error("Pregătit:", err))
        : null,
      t0 && stie.on ? tineCald(account, stie.id).catch((err) => console.error("Fișa caldă:", err)) : null,
      t0 && stil.id.length ? tineStil(account, stil.id, t0, oOra).catch((err) => console.error("Stil cald:", err)) : null,
    ]);
  });
  // După răspuns: îl salvează în memorie și, din când în când, învață ceva nou despre om.
  after(async () => {
    try {
      const total = await saveExchange(account, alLui, reply, "chat", conv);
      // Chogni e pornit din oficiu: dacă încă nu i s-a programat trezirea, o programăm acum.
      if (demo) return;
      await asiguraChogni(account, originOf(request)).catch((err) => console.error("Chogni programare:", err));
      // acordul se întreabă din nou aici: poate și l-a retras cât se scria răspunsul
      if (total > 0 && (total % 24 < alLui.length + 1 || (profile.invata && known.length === 0 && total >= 4)) && !(await acordRetras(account))) {
        const f = await fisa(account).catch(() => ({ on: false, l: [] }));
        if (!profile.invata && !f.on) return void (await pregatesteNucleu(account).catch((err) => console.error("Nucleu fundal:", err)));
        const learned = await cuScop(account, "Învață stilul", () => learnFromChat([...history.map((t) => ({ role: t.role, content: said(t) })), { role: "assistant", content: reply }], known, f.on ? f.l.map((x) => x.text) : null), { conv, mesaje_total: total });
        if (profile.invata) await updateMemories(account, learned.add, learned.remove);
        if (f.on) await invataFisa(account, learned.fapte, learned.afara).catch((err) => console.error("Fișa, învățat:", err));
        console.log(`Învățat (${total} mesaje): +${learned.add.length} −${learned.remove.length}`);
      }
      await pregatesteNucleu(account).catch((err) => console.error("Nucleu fundal:", err));
    } catch (err) {
      console.error(err);
    }
  });
  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}

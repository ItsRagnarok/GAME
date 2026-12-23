// Ce știe telefonul despre mailurile scrise de Fulger: dacă au plecat, dacă omul le-a schimbat, de pe ce adrese poate trimite.
// Adevărul e pe server (trimite-mail.ts); aici doar îl ținem la îndemână, ca să răspundă pe loc la apăsare.
// Fișierul e la fel pe site și în aplicație (nativ/src/lib/mail-stare.ts); diferă doar cum se cheamă serverul.

import { idMail, type BlocMail, type DeTrimis, type MailStiut, type RaspunsMail } from "./mail-bloc";

/** Un mail din chat, cum se vede acum în card. id și „la” rămân cum le-a scris Fulger; restul poate fi schimbat de om. */
export type MailDeTrimis = { id: string; de: string; catre: string; subiect: string; text: string; la: string; schimbat: boolean };

/** pierdut: s-a pierdut legătura după Trimite și încă n-am aflat dacă a plecat. */
type Stiut = RaspunsMail & { pierdut?: true };

export type Vazut = {
  /** null = încă nu știm (întrebăm serverul). */
  stari: Record<string, Stiut> | null;
  adrese: DeTrimis[] | null;
  /** Am întrebat și serverul n-a răspuns: nu știm nimic despre mailurile de aici. */
  picat?: boolean;
};

const NIMIC: Vazut = { stari: null, adrese: null };

/** De ce nu poate pleca acum un mail de pe adresa aleasă: voie = Google trebuie să ne lase; oprit, expirat, fara (nicio adresă) = se rezolvă din Conexiuni. */
export type Piedica = "voie" | "oprit" | "expirat" | "fara";
/** Ce se vede jos, în card.
 *  incarca = încă nu știm; nustiu = am întrebat și n-am aflat; gata = poate pleca;
 *  pleaca = îl mai poate opri; trimite = nu se mai poate opri. */
export type Fata = "incarca" | "nustiu" | "gata" | Piedica | "pleaca" | "trimite" | "trimis" | "renuntat" | "nesigur";

export type CardVazut = { m: MailDeTrimis; fata: Fata; piedica: Piedica | ""; gmail: boolean; eroare: string; refuzati: string; at: number };

/** Mailul scris de Fulger, plus ce a schimbat omul, plus ce știm despre el: exact ce arată cardul. */
export function vedeMail(b: BlocMail, v: Vazut): CardVazut {
  const id = idMail(b);
  const s = v.stari?.[id];
  const adresa = (e: string | undefined) => v.adrese?.find((a) => a.email === e);
  const gata = s && s.stare !== "ciorna";
  // De pe care pleacă: cum a rămas în card, apoi cea aleasă de Fulger, apoi prima de pe care se poate.
  const de = (gata && s.de) || (adresa(s?.de) ?? adresa(b.de) ?? v.adrese?.find((a) => a.poate === "da") ?? v.adrese?.[0])?.email || s?.de || b.de;
  const m: MailDeTrimis = { id, de, catre: s?.catre ?? b.catre, subiect: s?.subiect ?? b.subiect, text: s?.text ?? b.text, la: b.la, schimbat: s?.text !== undefined };
  const a = adresa(de);
  const piedica: Piedica | "" = !v.adrese || a?.poate === "da" ? "" : (a?.poate ?? "fara");
  const fata: Fata = s?.pierdut ? "nustiu" : gata ? (s.stare as Fata) : v.adrese ? piedica || "gata" : s ? "gata" : v.picat ? "nustiu" : "incarca";
  return { m, fata, piedica, gmail: a ? a.fel === "gmail" : /@(?:gmail|googlemail)\.com$/.test(de), eroare: s?.eroare ?? "", refuzati: s?.refuzati ?? "", at: s?.at ?? 0 };
}
const FARA_NET = "N-ai internet. Mailul n-a plecat.";
const inDrum = (s: MailStiut) => s.stare === "pleaca" || s.stare === "trimite";
/** Încă poate fi schimbat: n-a plecat și nici nu pleacă. */
const inMana = (s: MailStiut | undefined) => !s || s.stare === "ciorna" || s.stare === "renuntat";

/** Ceva ce a schimbat omul și serverul încă n-a confirmat. */
type Nespus = { m: MailDeTrimis; stare: "ciorna" | "renuntat"; /** Când, după ceasul serverului. */ at: number; /** N-a ajuns din prima (fără internet, aplicația închisă): între timp poate l-a schimbat de pe alt telefon. */ veche?: true };
/** Unde ținem pe telefon ce n-a aflat încă serverul (null = nimic de ținut). */
export type Depozit = { citeste: () => string | null | Promise<string | null>; scrie: (v: string | null) => unknown };

export function faceMailuri(cere: (cale: string, init?: RequestInit) => Promise<Response>, depozit?: Depozit) {
  const tot = new Map<string, Vazut>();
  const asculta = new Set<() => void>();
  /** Conversațiile despre care am întrebat, chiar dacă n-am primit răspuns. */
  const cerute = new Set<string>();
  const inLucru = new Map<string, Promise<Record<string, MailStiut> | null>>();
  /** A câta apăsare e, pe fiecare mail: un răspuns întârziat al uneia vechi nu strică ce a făcut omul după ea. */
  const apasari = new Map<string, number>();
  /** Numele ultimei apăsări pe Trimite, ca „Oprește” să o oprească și dacă ajunge la server înaintea ei. */
  const trimiteri = new Map<string, string>();
  /** Mailurile care așteaptă răspuns la Trimite: aici contează ce arată cardul, nu ce știa serverul dinainte. */
  const peDrum = new Set<string>();
  /** Ce a schimbat omul și serverul încă n-a confirmat (fără internet, de exemplu). Rămâne pe card și i-l spunem când răspunde,
   *  chiar dacă între timp a închis aplicația: altfel ar pleca textul vechi. */
  const nespuse = new Map<string, Nespus>();
  const seSpune = new Set<string>();
  /** De câte ori am încercat singuri să i le spunem. */
  const incercari = new Map<string, number>();
  /** Ce ne-a confirmat serverul și când, ca un răspuns pornit dinainte și ajuns abia acum să nu pună la loc ce era. */
  const confirmate = new Map<string, number>();
  let pas = 0;
  /** Cu cât e ceasul serverului înaintea telefonului. */
  let decalaj = 0;
  /** Cei care așteaptă să încerce din nou: „Mai încearcă” și întoarcerea internetului îi trezesc. */
  const treziri = new Set<() => void>();
  const ceasuri = new Map<string, ReturnType<typeof setTimeout>>();
  /** Crește când intră alt cont: ce era pe drum nu mai scrie nimic. */
  let cont = 0;

  const asteapta = (ms: number) =>
    new Promise<void>((ok) => {
      const gata = () => {
        clearTimeout(t);
        treziri.delete(gata);
        ok();
      };
      const t = setTimeout(gata, ms);
      treziri.add(gata);
    });
  const trezeste = () => [...treziri].forEach((f) => f());

  const tineMinte = () => {
    try {
      void depozit?.scrie(nespuse.size ? JSON.stringify([...nespuse].map(([k, { m, stare, at }]) => [k, { m, stare, at }])) : null);
    } catch {} // memoria telefonului e plină: rămân ținute minte cât e aplicația deschisă
  };
  const uitaNespus = (k: string) => {
    incercari.delete(k);
    if (nespuse.delete(k)) tineMinte();
  };
  /** O singură dată, înainte de prima întrebare: ce a rămas nespus de data trecută. */
  let incarcat: Promise<void> | null = null;
  const incarca = () =>
    (incarcat ??= (async () => {
      if (!depozit) return;
      const c = cont;
      try {
        const v = await depozit.citeste();
        if (!v || c !== cont) return;
        for (const [k, n] of JSON.parse(v) as [string, Nespus][]) {
          if (nespuse.has(k)) continue;
          nespuse.set(k, { ...n, veche: true });
          const conv = k.slice(0, k.lastIndexOf(":"));
          if (!vazut(conv).stari?.[n.m.id]) arata(conv, n);
        }
      } catch {}
    })());

  const pune = (conv: string, v: Vazut) => {
    tot.set(conv, v);
    asculta.forEach((f) => f());
  };
  const vazut = (conv: string) => tot.get(conv) ?? NIMIC;
  const scrie = (conv: string, id: string, s: Stiut) => pune(conv, { ...vazut(conv), stari: { ...vazut(conv).stari, [id]: s } });
  const cumEraInCard = (m: MailDeTrimis) => ({ de: m.de, ...(m.schimbat ? { catre: m.catre, subiect: m.subiect, text: m.text } : {}) });
  /** Ce știe serverul, cu ce a schimbat omul între timp deasupra. */
  const cuNespuse = (conv: string, id: string, s: RaspunsMail | undefined) => {
    const n = nespuse.get(`${conv}:${id}`);
    return n && inMana(s) ? { at: Date.now(), ...s, ...cumEraInCard(n.m), stare: n.stare } : s;
  };
  const arata = (conv: string, n: Nespus) => scrie(conv, n.m.id, cuNespuse(conv, n.m.id, undefined)!);
  /** Ce a zis serverul. Dacă pleacă chiar acum (apăsat pe alt telefon, sau cererea a ajuns de două ori), ne uităm din nou până aflăm cum s-a terminat. */
  const deLaServer = (conv: string, id: string, s: RaspunsMail) => {
    confirmate.set(`${conv}:${id}`, ++pas);
    scrie(conv, id, cuNespuse(conv, id, s)!);
    if (inDrum(s)) maiTarziu(conv, 3000);
  };
  const apasare = (k: string) => {
    const n = (apasari.get(k) ?? 0) + 1;
    apasari.set(k, n);
    return () => apasari.get(k) === n;
  };

  const post = (body: object) =>
    cere("/api/fulger/mail/trimite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => {
      const j = (await r.json().catch(() => null)) as (RaspunsMail & { eroare?: string }) | null;
      // N-a răspuns serverul nostru, ci cineva de pe drum: nu știm ce s-a întâmplat cu cererea.
      if (!j && (r.ok || r.status >= 500)) throw new Error(`Răspuns ${r.status}`);
      return { ok: r.ok && !!j?.stare, j, eroare: j?.eroare, respins: r.status === 400 };
    });

  /** Întreabă serverul ce s-a întâmplat cu mailurile din conversația asta. null = n-a răspuns. */
  function intreaba(conv: string): Promise<Record<string, MailStiut> | null> {
    cerute.add(conv);
    const deja = inLucru.get(conv);
    if (deja) return deja;
    const inainte = new Map(apasari);
    const deLa = pas;
    const c = cont;
    const p = incarca()
      .then(() => cere(`/api/fulger/mail/trimite?conv=${encodeURIComponent(conv)}`))
      .then(async (r) => {
        if (!r.ok) return null;
        const j = (await r.json()) as { stari: Record<string, MailStiut>; adrese: DeTrimis[]; acum?: number };
        if (c !== cont) return null;
        if (j.acum) decalaj = j.acum - Date.now();
        const stari: Record<string, Stiut> = { ...j.stari };
        // Ce a apăsat omul cât așteptam e mai nou decât răspunsul ăsta.
        for (const [id, s] of Object.entries(vazut(conv).stari ?? {})) {
          const k = `${conv}:${id}`;
          if (peDrum.has(k) || apasari.get(k) !== inainte.get(k) || (confirmate.get(k) ?? 0) > deLa) stari[id] = s;
        }
        for (const [k, n] of nespuse) {
          if (!k.startsWith(`${conv}:`) || peDrum.has(k)) continue;
          const s = stari[n.m.id];
          if (s?.stare === "trimis" || s?.stare === "nesigur") uitaNespus(k); // a plecat așa cum era: nu mai e nimic de schimbat
          else if (n.veche && s && inMana(s) && s.at > n.at) uitaNespus(k); // între timp l-a schimbat de pe alt telefon: aceea e ultima variantă
          else stari[n.m.id] = cuNespuse(conv, n.m.id, s)!;
        }
        pune(conv, { stari, adrese: j.adrese });
        for (const k of nespuse.keys()) if (k.startsWith(`${conv}:`)) spune(conv, k);
        if (Object.values(j.stari).some(inDrum)) maiTarziu(conv, 3000);
        return j.stari;
      })
      .catch(() => null)
      .then((st) => {
        if (inLucru.get(conv) === p) inLucru.delete(conv);
        // Prima întrebare a căzut: cardul spune că nu știe, și mai încercăm o dată singuri.
        if (!st && c === cont && !vazut(conv).adrese && !vazut(conv).picat) {
          pune(conv, { ...vazut(conv), picat: true });
          maiTarziu(conv, 4000);
        }
        return st;
      });
    inLucru.set(conv, p);
    return p;
  }
  const citeste = (conv: string) => {
    const p = intreaba(conv).then((s) => !!s);
    trezeste();
    return p;
  };

  /** Se uită din nou peste „ms”. Dacă nu răspunde nimeni, insistă cât timp un mail e încă „Se trimite…”. */
  function maiTarziu(conv: string, ms: number) {
    const c = cont;
    clearTimeout(ceasuri.get(conv));
    ceasuri.set(
      conv,
      setTimeout(() => {
        void intreaba(conv).then((st) => {
          if (!st && c === cont && Object.values(vazut(conv).stari ?? {}).some(inDrum)) maiTarziu(conv, Math.min(15_000, ms * 1.5));
        });
      }, ms),
    );
  }

  /** Îi spune serverului ce a schimbat omul. Câte una pe rând, ca ultima schimbare să rămână ultima. */
  function spune(conv: string, k: string) {
    const n = nespuse.get(k);
    if (!n || seSpune.has(k) || peDrum.has(k)) return;
    const c = cont;
    seSpune.add(k);
    void post({ fac: n.stare === "ciorna" ? "ciorna" : "renunta", conv, ...n.m })
      .catch(() => null)
      .then((r) => {
        if (c !== cont) return;
        seSpune.delete(k);
        if (r?.respins) return uitaNespus(k);
        if (!r?.ok) {
          n.veche = true;
          return reia(conv, k);
        }
        if (nespuse.get(k) !== n) return spune(conv, k);
        confirmate.set(k, ++pas);
        uitaNespus(k);
        // Între timp plecase, de pe alt telefon: cardul arată ce s-a întâmplat de fapt.
        if (r.j!.stare !== n.stare && !peDrum.has(k)) deLaServer(conv, n.m.id, r.j!);
      });
  }

  /** N-a ajuns la server: rămâne pe card și mai încercăm de câteva ori, tot mai rar; apoi când răspunde serverul la altceva.
   *  Întâi citim: dacă între timp l-a schimbat de pe alt telefon, rămâne aceea (intreaba le compară, apoi îi spune serverului). */
  function reia(conv: string, k: string) {
    const c = cont;
    const i = incercari.get(k) ?? 0;
    incercari.set(k, i + 1);
    if (i < 6)
      setTimeout(() => {
        if (c === cont && nespuse.has(k)) void intreaba(conv).then((st) => void (st || c !== cont || !nespuse.has(k) || reia(conv, k)));
      }, 2000 * 2 ** i);
  }

  return {
    abonare: (f: () => void) => {
      asculta.add(f);
      return () => void asculta.delete(f);
    },
    vazut,
    citeste,
    /** Ai revenit în aplicație, din Conexiuni sau pe internet: poate a plecat de pe alt telefon, poate s-au schimbat adresele. */
    reciteste: () => {
      cerute.forEach((conv) => void intreaba(conv));
      trezeste();
    },

    /** Trimite. Până răspunde serverul (cel puțin 5 secunde), cardul arată „Se trimite…”. „iar” = nu era sigur dacă plecase. */
    async trimite(conv: string, m: MailDeTrimis, iar = false) {
      const k = `${conv}:${m.id}`;
      const eTot = apasare(k);
      const ap = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      trimiteri.set(k, ap);
      const inCard = cumEraInCard(m);
      const ramane = (eroare: string) => scrie(conv, m.id, { stare: iar ? "nesigur" : "ciorna", at: Date.now(), ...inCard, ...(eroare ? { eroare } : {}) });
      const gata = (s: RaspunsMail) => {
        peDrum.delete(k);
        uitaNespus(k); // odată cu Trimite a primit și ce era în card
        deLaServer(conv, m.id, s);
      };
      scrie(conv, m.id, { stare: "pleaca", at: Date.now(), ...inCard });
      peDrum.add(k);
      try {
        const r = await post({ fac: "trimite", conv, ...m, ap, ...(iar ? { iar: true } : {}) });
        if (!eTot()) return;
        if (!r.ok) {
          peDrum.delete(k);
          ramane(r.eroare || "Nu merge acum. Mai încearcă.");
          return spune(conv, k);
        }
        gata(r.j!);
        // A cerut voie de la Google sau a găsit adresa oprită: lista de adrese e alta decât știam. Greșeala rămâne pe card.
        if (r.j!.eroare) {
          peDrum.add(k);
          await intreaba(conv);
          if (eTot()) peDrum.delete(k);
        }
      } catch {
        // S-a pierdut legătura: poate cererea a ajuns, poate nu. Serverul știe; întrebăm până răspunde.
        // Prea mult „Se trimite…”: îi spunem că nu putem afla. Alt Trimite n-are voie până nu știm ce s-a întâmplat cu ăsta.
        const nuAflam = (i: number) => void (i >= 9 && scrie(conv, m.id, { stare: "pleaca", at: Date.now(), ...inCard, pierdut: true }));
        for (let i = 0; eTot(); i++) {
          await asteapta(i === 0 ? 1500 : i < 10 ? 3000 : 15_000);
          if (!eTot()) return;
          const st = await intreaba(conv);
          if (!eTot()) return;
          if (!st) {
            nuAflam(i);
            continue;
          }
          const s = st[m.id];
          const nuStieDeEa = (x: MailStiut | undefined) => inMana(x) || (iar && x?.stare === "nesigur");
          if (!nuStieDeEa(s)) return gata(s);
          // Serverul nu știe de ea. O oprim, ca să nu plece dacă ajunge abia acum, după ce i-am spus omului că n-a plecat.
          const o = await post({ fac: "opreste", conv, ...m, ap }).catch(() => null);
          if (!eTot()) return;
          if (!o?.ok) {
            nuAflam(i);
            continue;
          }
          if (!nuStieDeEa(o.j!)) return gata(o.j!);
          peDrum.delete(k);
          // Apăsarea asta sigur n-a trimis nimic. „Nu știu sigur” rămâne doar dacă o știe și serverul, de la una dinainte.
          if (o.j!.stare === "nesigur") deLaServer(conv, m.id, o.j!);
          else scrie(conv, m.id, { stare: "ciorna", at: Date.now(), ...inCard, eroare: FARA_NET });
          return spune(conv, k);
        }
      }
    },

    /** „Oprește”. Doar serverul știe dacă a mai prins-o, așa că întrebăm până răspunde. */
    async opreste(conv: string, m: MailDeTrimis) {
      const k = `${conv}:${m.id}`;
      const eTot = apasare(k);
      const ap = trimiteri.get(k);
      for (let i = 0; eTot() && i < 40; i++) {
        const r = await post({ fac: "opreste", conv, ...m, ...(ap ? { ap } : {}) }).catch(() => null);
        if (!eTot()) return;
        if (r?.ok) {
          peDrum.delete(k);
          deLaServer(conv, m.id, r.j!);
          return spune(conv, k);
        }
        if (i === 8) scrie(conv, m.id, { stare: "pleaca", at: Date.now(), ...cumEraInCard(m), pierdut: true });
        await asteapta(Math.min(15_000, 700 * 1.5 ** i));
      }
      if (!eTot()) return;
      peDrum.delete(k);
      maiTarziu(conv, 15_000);
    },

    /** A schimbat mailul (sau l-a adus înapoi). Se vede pe loc; serverul află în spate, iar la trimis pleacă oricum ce e în card. */
    tine(conv: string, m: MailDeTrimis, stare: "ciorna" | "renuntat") {
      const k = `${conv}:${m.id}`;
      apasare(k);
      peDrum.delete(k);
      nespuse.set(k, { m, stare, at: Date.now() + decalaj });
      incercari.delete(k);
      void incarca().then(tineMinte);
      scrie(conv, m.id, { stare, at: Date.now(), ...cumEraInCard(m) });
      spune(conv, k);
    },

    /** A șters conversația: ce n-a aflat încă serverul nu mai pleacă de aici, iar cardurile scrise după întreabă din nou.
     *  „pana” = când a șters-o, dacă a șters-o de pe alt telefon: ce a schimbat după rămâne. */
    sterge(conv: string, pana = Infinity) {
      void incarca().then(() => {
        const raman: Nespus[] = [];
        for (const [k, n] of nespuse)
          if (k.startsWith(`${conv}:`)) {
            if (n.at > pana) raman.push(n);
            else uitaNespus(k);
          }
        // Cardul întreabă singur când nu mai știe adresele; dacă nici înainte nu le știa, îi rămâne „Mai încearcă”.
        pune(conv, vazut(conv).adrese ? NIMIC : { ...vazut(conv), stari: null });
        for (const n of raman) arata(conv, n);
      });
    },

    /** Alt cont pe același telefon: nimic din ce știam nu mai e bun. */
    uita() {
      cont++;
      ceasuri.forEach((t) => clearTimeout(t));
      ceasuri.clear();
      peDrum.clear();
      nespuse.clear();
      incarcat = Promise.resolve();
      tineMinte();
      incercari.clear();
      confirmate.clear();
      decalaj = 0;
      seSpune.clear();
      trimiteri.clear();
      cerute.clear();
      inLucru.clear();
      apasari.forEach((n, k) => apasari.set(k, n + 1));
      tot.clear();
      asculta.forEach((f) => f());
    },
  };
}

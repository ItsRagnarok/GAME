// Ce știe telefonul despre mailurile scrise de Fulger: dacă au plecat, dacă omul le-a schimbat, de pe ce adrese poate trimite.
// Adevărul e pe server (trimite-mail.ts); aici doar îl ținem la îndemână, ca să răspundă pe loc la apăsare.
// Fișierul e la fel pe site și în aplicație (nativ/src/lib/mail-stare.ts); diferă doar cum se cheamă serverul.

import { idMail, type BlocMail, type DeTrimis, type MailStiut, type RaspunsMail } from "./mail-bloc";

/** Un mail din chat, cum se vede acum în card. id și „la” rămân cum le-a scris Fulger; restul poate fi schimbat de om. */
export type MailDeTrimis = { id: string; de: string; catre: string; subiect: string; text: string; la: string; schimbat: boolean };

export type Vazut = {
  /** null = încă nu știm (întrebăm serverul). */
  stari: Record<string, RaspunsMail> | null;
  adrese: DeTrimis[] | null;
};

const NIMIC: Vazut = { stari: null, adrese: null };

/** Ce se vede jos, în card.
 *  incarca = încă nu știm; gata = poate pleca; voie = Google trebuie să ne lase; oprit, expirat, fara = se rezolvă din Conexiuni;
 *  pleaca = îl mai poate opri; trimite = nu se mai poate opri. */
export type Fata = "incarca" | "gata" | "voie" | "oprit" | "expirat" | "fara" | "pleaca" | "trimite" | "trimis" | "renuntat" | "nesigur";

export type CardVazut = { m: MailDeTrimis; fata: Fata; eroare: string; refuzati: string; at: number };

/** Mailul scris de Fulger, plus ce a schimbat omul, plus ce știm despre el: exact ce arată cardul. „picat” = serverul n-a răspuns. */
export function vedeMail(b: BlocMail, v: Vazut, picat = false): CardVazut {
  const id = idMail(b);
  const s = v.stari?.[id];
  const adresa = (e: string | undefined) => v.adrese?.find((a) => a.email === e);
  const gata = s && s.stare !== "ciorna";
  // De pe care pleacă: cum a rămas în card, apoi cea aleasă de Fulger, apoi prima de pe care se poate.
  const de = (gata && s.de) || (adresa(s?.de) ?? adresa(b.de) ?? v.adrese?.find((a) => a.poate === "da") ?? v.adrese?.[0])?.email || s?.de || b.de;
  const m: MailDeTrimis = { id, de, catre: s?.catre ?? b.catre, subiect: s?.subiect ?? b.subiect, text: s?.text ?? b.text, la: b.la, schimbat: s?.text !== undefined };
  const poate = adresa(de)?.poate;
  const fata: Fata = gata ? (s.stare as Fata) : !v.adrese ? (picat || s ? "gata" : "incarca") : !poate ? "fara" : poate === "da" ? "gata" : poate;
  return { m, fata, eroare: s?.eroare ?? "", refuzati: s?.refuzati ?? "", at: s?.at ?? 0 };
}
const FARA_NET = "N-ai internet. Mailul n-a plecat.";

export function faceMailuri(cere: (cale: string, init?: RequestInit) => Promise<Response>) {
  const tot = new Map<string, Vazut>();
  const asculta = new Set<() => void>();
  const inLucru = new Map<string, Promise<boolean>>();
  /** A câta apăsare e, pe fiecare mail: un răspuns întârziat al uneia vechi nu strică ce a făcut omul după ea. */
  const apasari = new Map<string, number>();
  /** Ce a apăsat omul și serverul încă n-a confirmat: aici contează ce arată cardul, nu ce știa serverul dinainte. */
  const peDrum = new Set<string>();
  const ceasuri = new Map<string, ReturnType<typeof setTimeout>>();

  const pune = (conv: string, v: Vazut) => {
    tot.set(conv, v);
    asculta.forEach((f) => f());
  };
  const vazut = (conv: string) => tot.get(conv) ?? NIMIC;
  const scrie = (conv: string, id: string, s: RaspunsMail) => pune(conv, { ...vazut(conv), stari: { ...vazut(conv).stari, [id]: s } });
  const inDrum = (s: MailStiut) => s.stare === "pleaca" || s.stare === "trimite";
  /** Ce a zis serverul. Dacă pleacă chiar acum (apăsat pe alt telefon, sau cererea a ajuns de două ori), ne uităm din nou până aflăm cum s-a terminat. */
  const deLaServer = (conv: string, id: string, s: RaspunsMail) => {
    scrie(conv, id, s);
    if (inDrum(s)) maiTarziu(conv, 3000);
  };
  const apasare = (k: string) => {
    const n = (apasari.get(k) ?? 0) + 1;
    apasari.set(k, n);
    return () => apasari.get(k) === n;
  };

  const trimite = (body: object) =>
    cere("/api/fulger/mail/trimite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => {
      const j = (await r.json().catch(() => null)) as (RaspunsMail & { eroare?: string }) | null;
      return { ok: r.ok && !!j?.stare, j, eroare: j?.eroare };
    });

  /** Întreabă serverul ce s-a întâmplat cu mailurile din conversația asta. false = n-a răspuns. */
  function citeste(conv: string): Promise<boolean> {
    const deja = inLucru.get(conv);
    if (deja) return deja;
    const inainte = new Map(apasari);
    const p = cere(`/api/fulger/mail/trimite?conv=${encodeURIComponent(conv)}`)
      .then(async (r) => {
        if (!r.ok) return false;
        const j = (await r.json()) as { stari: Record<string, MailStiut>; adrese: DeTrimis[] };
        const acum = vazut(conv).stari ?? {};
        // Ce a apăsat omul cât așteptam e mai nou decât răspunsul ăsta.
        const noi = Object.fromEntries(Object.entries(acum).filter(([id]) => peDrum.has(`${conv}:${id}`) || apasari.get(`${conv}:${id}`) !== inainte.get(`${conv}:${id}`)));
        pune(conv, { stari: { ...j.stari, ...noi }, adrese: j.adrese });
        if (Object.values(j.stari).some(inDrum)) maiTarziu(conv, 3000);
        return true;
      })
      .catch(() => false)
      .finally(() => inLucru.delete(conv));
    inLucru.set(conv, p);
    return p;
  }

  function maiTarziu(conv: string, ms: number) {
    clearTimeout(ceasuri.get(conv));
    ceasuri.set(
      conv,
      setTimeout(() => void citeste(conv), ms),
    );
  }

  return {
    abonare: (f: () => void) => {
      asculta.add(f);
      return () => void asculta.delete(f);
    },
    vazut,
    citeste,
    /** Ai revenit în aplicație sau din Conexiuni: poate a plecat de pe alt telefon, poate s-au schimbat adresele. */
    reciteste: () => tot.forEach((_v, conv) => void citeste(conv)),

    /** Trimite. Până răspunde serverul (cel puțin 5 secunde), cardul arată „Se trimite…”. „iar” = nu era sigur dacă plecase. */
    async trimite(conv: string, m: MailDeTrimis, iar = false) {
      const k = `${conv}:${m.id}`;
      const eTot = apasare(k);
      const schimbat = { de: m.de, ...(m.schimbat ? { catre: m.catre, subiect: m.subiect, text: m.text } : {}) };
      scrie(conv, m.id, { stare: "pleaca", at: Date.now(), ...schimbat });
      peDrum.add(k);
      try {
        const r = await trimite({ fac: "trimite", conv, ...m, ...(iar ? { iar: true } : {}) });
        if (!eTot()) return;
        peDrum.delete(k);
        deLaServer(conv, m.id, r.ok ? r.j! : { stare: iar ? "nesigur" : "ciorna", at: Date.now(), ...schimbat, eroare: r.eroare || "Nu merge acum. Mai încearcă." });
        // A cerut voie de la Google sau a găsit adresa oprită: lista de adrese e alta decât știam. Greșeala rămâne pe card.
        if (r.ok && r.j!.eroare) {
          peDrum.add(k);
          await citeste(conv);
          if (eTot()) peDrum.delete(k);
        }
      } catch {
        // S-a pierdut legătura: poate cererea a ajuns, poate nu. Serverul știe; întrebăm până răspunde.
        for (let i = 0; i < 10; i++) {
          await new Promise((ok) => setTimeout(ok, i ? 3000 : 1500));
          if (!eTot()) return;
          peDrum.delete(k);
          const stim = await citeste(conv);
          if (!eTot()) return;
          const s = vazut(conv).stari?.[m.id];
          if (!stim || (s && inDrum(s))) continue;
          if (!s || s.stare === "ciorna" || s.stare === "renuntat") scrie(conv, m.id, { stare: "ciorna", at: Date.now(), ...schimbat, eroare: FARA_NET });
          return;
        }
        if (eTot()) scrie(conv, m.id, { stare: "nesigur", at: Date.now(), ...schimbat });
      }
    },

    /** „Oprește”. Doar serverul știe dacă a mai prins-o, așa că așteptăm ce zice el. */
    async opreste(conv: string, m: MailDeTrimis) {
      const k = `${conv}:${m.id}`;
      const eTot = apasare(k);
      peDrum.delete(k);
      const r = await trimite({ fac: "opreste", conv, ...m }).catch(() => null);
      if (!eTot()) return;
      if (r?.ok) deLaServer(conv, m.id, r.j!);
      else maiTarziu(conv, 2000); // n-a ajuns: vedem ce s-a întâmplat
    },

    /** A schimbat mailul (sau l-a adus înapoi). Se vede pe loc; serverul află în spate, iar la trimis pleacă oricum ce e în card. */
    tine(conv: string, m: MailDeTrimis, stare: "ciorna" | "renuntat") {
      const k = `${conv}:${m.id}`;
      const eTot = apasare(k);
      peDrum.add(k); // dacă serverul nu află (fără internet), rămâne cum a lăsat omul
      scrie(conv, m.id, { stare, at: Date.now(), de: m.de, ...(m.schimbat ? { catre: m.catre, subiect: m.subiect, text: m.text } : {}) });
      void trimite({ fac: stare === "ciorna" ? "ciorna" : "renunta", conv, ...m })
        // Între timp plecase, de pe alt telefon: cardul arată ce s-a întâmplat de fapt.
        .then((r) => {
          if (!r.ok || !eTot()) return;
          peDrum.delete(k);
          if (r.j!.stare !== stare) deLaServer(conv, m.id, r.j!);
        })
        .catch(() => {});
    },

    /** Alt cont pe același telefon: nimic din ce știam nu mai e bun. */
    uita() {
      ceasuri.forEach((t) => clearTimeout(t));
      ceasuri.clear();
      peDrum.clear();
      apasari.forEach((n, k) => apasari.set(k, n + 1));
      tot.clear();
      asculta.forEach((f) => f());
    },
  };
}

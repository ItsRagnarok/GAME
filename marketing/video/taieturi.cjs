// Tăieturi din poveștile existente (PLAN-format-nou.md, partea 3a; SCRIPTURI-scurte-ro.md și SCRIPTURI-scurte-en.md, A–C):
// 15 s și 30 s cu preț, bumpere de 6 s fără preț. Refolosesc vocea și timpii cuvintelor din poveste/ (în engleză, poveste/en/).
// Fiecare tăietură alege propozițiile (P00, P01…, „pret”) și scenele poveștii, după nume; titlul de sus se poate schimba („h”).
// În română indicii din titluri sunt cuvintele vocii românești; în engleză sunt cuvinte căutate în vocea engleză, ca în poveste2-en.cjs.
// Engleza: propoziția cu prețul („Twenty-five lei…”) se înlocuiește cu voceFinal („Five ninety-nine a month, on fulger dot app.”, Nick).
module.exports = (CLIPURI, r, l) => {
  const LANSARE = "preț de lansare, până pe 31 ianuarie 2027";
  const PRET_EN = "$5.99 A MONTH";
  const VOCE_FINAL = { voce: "poveste/en/pret.mp3", cuvinte: "poveste/en/pret-cuvinte.json", gain: -2 };
  const NUME_EN = { drum: "drum", hartia: "paperwork", uitatul: "forgetting", seara: "evenings", mesajul: "message", mainile: "hands", dimineata: "morning" };

  // [scena, { h, a }]: scena din poveste, cu titlul (h) și opțiunile (a) schimbate unde e nevoie.
  // ro/en: propozițiile și scenele pe limbă (de obicei la fel; en are titlurile lui).
  const T = {
    // ── 15 s ──
    "t15-drum": {
      ro: { p: ["P00", "P13", "pret"], sc: [["cumpar"], ["banda", { h: [[l("Fulger:"), 129], [" Mail.", 131], [" Mementouri.", 139]] }], ["final"]] },
      en: { p: ["P00", "P13", "pret"], sc: [["cumpar"], ["banda", { h: [[l("Fulger:"), "it"], [" Email.", "email"], [" Reminders.", "reminders"]] }], ["final"]] },
    },
    "t15-hartia": {
      ro: { p: ["P00", "P20", "pret"], sc: [["h_scrisoare"], ["hub", { h: [[l("Fulger:"), 172], [" o poză.", 176], [`<br>${l("Pe înțeles.")}`, 179]] }], ["final"]] },
      en: { p: ["P00", "P20", "pret"], sc: [["h_scrisoare"], ["hub", { h: [[l("Fulger:"), "today"], [" One photo.", "paperwork"], [`<br>${l("Plain English.")}`, "calendar"]] }], ["final"]] },
    },
    "t15-uitatul": {
      ro: { p: ["P00", "P01", "P02", "P24", "pret"], sc: [["u_uitat"], ["hub", { h: [[l("Fulger"), 158], [" ține minte.", 159], ["<br>Scrie primul.", 161], [` ${l("Te sună.")}`, 165]] }], ["final"]] },
      en: { p: ["P00", "P01", "P02", "P24", "pret"], sc: [["u_uitat"], ["hub", { h: [[l("Fulger"), "today"], [" remembers.", "remembers"], ["<br>Messages first.", "messages"], [` ${l("Calls you.")}`, "calls"]] }], ["final"]] },
    },
    "t15-seara": {
      ro: { p: ["P00", "P20", "pret"], sc: [["s_ora"], ["hub", { h: [[l("Fulger:"), 155], [" scrie.", 156], [" Citește.", 157], ["<br>Amintește.", 159], [` ${l("Te sună.")}`, 161]] }], ["final"]] },
      en: { p: ["P00", "P20", "pret"], sc: [["s_ora"], ["hub", { h: [[l("Fulger:"), "today"], [" Writes.", "writes"], [" Reads.", "reads"], ["<br>Reminds.", "reminds"], [` ${l("Calls you.")}`, "calls"]] }], ["final"]] },
    },
    "t15-mesajul": {
      ro: { p: ["P00", "P10", "P26", "pret"], sc: [["m_scrie"], ["m_variante"], ["alege", { h: [[l("Fulger"), 164], [" scrie", 167], [`<br>${l("ca tine.")}`, 168]] }], ["final"]] },
      en: { p: ["P00", "P10", "P26", "pret"], sc: [["m_scrie"], ["m_variante"], ["alege", { h: [[l("Fulger"), "we"], [" writes", "write"], [`<br>${l("like you.")}`, "like"]] }], ["final"]] },
    },
    "t15-mainile": {
      ro: { p: ["P00", "P01", "P29", "pret"], sc: [["n_maini"], ["n_ocupat", { h: [["Gătești.", 8]] }], ["hub", { h: [[l("Fulger:"), 170], [" ascultă.", 171], [" Vorbește.", 172], ["<br>Ține minte.", 173], [` ${l("Te sună.")}`, 176]] }], ["final"]] },
      en: { p: ["P00", "P01", "P29", "pret"], sc: [["n_maini"], ["n_ocupat", { h: [["You're cooking.", "cooking"]] }], ["hub", { h: [[l("Fulger:"), "today"], [" Listens.", "listens"], [" Talks.", "talks"], ["<br>Remembers.", "remembers"], [` ${l("Calls you.")}`, "calls"]] }], ["final"]] },
    },
    "t15-dimineata": {
      ro: { p: ["P00", "P28", "pret"], sc: [["i_trezit"], ["hub", { h: [[l("Fulger:"), 167], [" mail.", 170], [" Calendar.", 173], [`<br>${l("Scrie primul.")}`, 176]] }], ["final"]] },
      en: { p: ["P00", "P28", "pret"], sc: [["i_trezit"], ["hub", { h: [[l("Fulger:"), "today"], [" Email.", "email"], [" Calendar.", "calendar"], [`<br>${l("Messages first.")}`, "messages"]] }], ["final"]] },
    },
    // ── 30 s ── (Drum de 30 s nu se face: are comparația de preț cu alți asistenți; se folosește cel de 15 s)
    "t30-hartia": {
      ro: { p: ["P00", "P03", "P04", "P11", "P12", "P16", "P17", "P22", "pret"], sc: [["h_scrisoare"], ["h_intrebari", { h: [[r("Plătesc?"), 37], ["<br>Până când?", 39]] }], ["pornit"], ["h_dorit"], ["h_contabil"], ["parte"], ["final"]] },
      en: { p: ["P00", "P03", "P04", "P11", "P12", "P16", "P17", "P22", "pret"], sc: [["h_scrisoare"], ["h_intrebari", { h: [[r("Do I pay?"), "pay"], ["<br>By when?", "by"]] }], ["pornit"], ["h_dorit"], ["h_contabil"], ["parte"], ["final"]] },
    },
    "t30-uitatul": {
      ro: { p: ["P00", "P01", "P02", "P06", "P11", "P12", "P14", "P15", "P19", "P26", "pret"], sc: [["u_uitat"], ["u_liste", { aduna: true, h: [["Liste.", 35], [" Notițe.", 36], [" Alarme.", 37]] }], ["u_bune"], ["u_obosit"], ["pornit"], ["u_intrebat"], ["u_suna"], ["parte"], ["final"]] },
      en: { p: ["P00", "P01", "P02", "P06", "P11", "P12", "P14", "P15", "P19", "P26", "pret"], sc: [["u_uitat"], ["u_liste", { aduna: true, h: [["Lists.", "you"], [" Notes.", "make"], [" Alarms.", "lists"]] }], ["u_bune"], ["u_obosit"], ["pornit"], ["u_intrebat"], ["u_suna"], ["parte"], ["final"]] },
    },
    "t30-seara": {
      ro: { p: ["P00", "P01", "P02", "P06", "P07", "P13", "P20", "P22", "pret"], sc: [["s_ora"], ["s_mesaje", { aduna: true, h: [["Mailuri.", 15], [" Oferte.", 16], [`<br>${r("Facturi.")}`, 16]] }], ["s_firma"], ["s_seara"], ["pornit"], ["hub", { h: [["Scrie.", 156], [" Citește.", 157], [" Amintește.", 159], [`<br>${l("Te sună.")}`, 161]] }], ["parte"], ["final"]] },
      en: { p: ["P00", "P01", "P02", "P06", "P07", "P13", "P20", "P22", "pret"], sc: [["s_ora"], ["s_mesaje", { aduna: true, h: [["Emails.", "then"], [" Quotes.", "come"], [`<br>${r("Invoices.")}`, "emails"]] }], ["s_firma"], ["s_seara"], ["pornit"], ["hub", { h: [["Writes.", "writes"], [" Reads.", "reads"], [" Reminds.", "reminds"], [`<br>${l("Calls you.")}`, "calls"]] }], ["parte"], ["final"]] },
    },
    "t30-mesajul": {
      ro: { p: ["P00", "P01", "P02", "P03", "P10", "P18", "P19", "P20", "P26", "P29", "pret"], sc: [["m_scrie"], ["m_cui"], ["m_variante"], ["pornit"], ["m_dorit"], ["alege"], ["parte"], ["final"]] },
      en: { p: ["P00", "P01", "P02", "P03", "P10", "P18", "P19", "P20", "P26", "P29", "pret"], sc: [["m_scrie"], ["m_cui"], ["m_variante"], ["pornit"], ["m_dorit"], ["alege"], ["parte"], ["final"]] },
    },
    "t30-mainile": {
      ro: { p: ["P00", "P01", "P05", "P08", "P12", "P17", "P18", "P20", "P31", "pret"], sc: [["n_maini"], ["n_ocupat", { h: [["Gătești.", 8]] }], ["n_gand", { h: [["Un gând:", 23], [`<br>${r("Service.")}`, 28]] }], ["n_tasta", { aduna: true, h: [["Totul se ", 41], [r("scrie."), 43]] }], ["n_incolo"], ["pornit"], ["n_dorit"], ["n_asculta"], ["parte"], ["final"]] },
      // engleza lasă afară P31 („If you want to be part of the story…”), ca să rămână sub 30 s (scriptul EN, T30-06)
      en: { p: ["P00", "P01", "P05", "P08", "P12", "P17", "P18", "P20", "pret"], sc: [["n_maini"], ["n_ocupat", { h: [["You're cooking.", "cooking"]] }], ["n_gand", { h: [["A thought:", "thought"], [`<br>${r("The mechanic.")}`, "mechanic"]] }], ["n_tasta", { aduna: true, h: [["Everything gets ", "everything"], [r("typed."), "typed"]] }], ["n_incolo"], ["pornit"], ["n_dorit"], ["n_asculta"], ["final"]] },
    },
    "t30-dimineata": {
      ro: { p: ["P00", "P02", "P03", "P04", "P07", "P18", "P19", "P21", "P23", "P30", "pret"], sc: [["i_trezit"], ["i_notif", { h: [["Mailuri.", 20], [" Notificări.", 21], ["<br>Calendar.", 22]] }], ["i_scapa", { aduna: true }], ["pornit"], ["i_dorit"], ["i_legat"], ["i_primul"], ["parte"], ["final"]] },
      en: { p: ["P00", "P02", "P03", "P04", "P07", "P18", "P19", "P21", "P23", "P30", "pret"], sc: [["i_trezit"], ["i_notif", { h: [["Emails.", "emails"], [" Notifications.", "notifications"], ["<br>Calendar.", "calendar"]] }], ["i_scapa", { aduna: true }], ["pornit"], ["i_dorit"], ["i_legat"], ["i_primul"], ["parte"], ["final"]] },
    },
  };

  // ── bumpere de 6 s: vocea hook-ului, apoi cardul fără preț (trăsnetul, FULGER, o replică, fulger.app) ──
  const B = {
    drum: { p: ["P00"], sc: "cumpar", card: ["Mail. Mementouri. <l>Te sună.</l>", "Email. Reminders. <l>Calls you.</l>"] },
    hartia: { p: ["P03", "P04"], sc: "h_intrebari", h: [[[r("Plătesc?"), 37], ["<br>Până când?", 39]], [[r("Do I pay?"), "pay"], ["<br>By when?", "by"]]], card: ["O poză. <l>Pe înțeles.</l>", "One photo. <l>Plain English.</l>"] },
    uitatul: { p: ["P00"], sc: "u_uitat", h: [[["Câte lucruri ai ", 0], [r("uitat?"), 3]], [["How many things", "how"], ["<br>did you ", "did"], [r("forget?"), "forget"]]], card: ["<l>Ține minte el.</l>", "<l>It remembers for you.</l>"] },
    seara: { p: ["P00"], sc: "s_ora", card: ["<l>Ia-ți serile înapoi.</l>", "<l>Take your evenings back.</l>"] },
    mesajul: { p: ["P00"], sc: "m_scrie", h: [[["De câte ori ai ", 0], [r("rescris?"), 4]], [["How many times did you ", "how"], [r("rewrite it?"), "rewrite"]]], card: ["Scrie <l>ca tine.</l>", "Writes <l>like you.</l>"] },
    mainile: { p: ["P00"], sc: "n_maini", h: [[["Mâinile ", 0], [r("ocupate?"), 7]], [["Hands ", "how"], [r("full?"), "full"]]], card: ["Tu vorbești.<br><l>El ține minte.</l>", "You talk.<br><l>It remembers.</l>"] },
    dimineata: { p: ["P00"], sc: "i_trezit", card: ["Ce am azi? <l>Pe scurt.</l>", "What do I have today? <l>In short.</l>"] },
  };

  const scene = (baza, lista) => lista.map(([nume, o = {}]) => {
    const s = baza.sc.find((x) => x.s === nume);
    if (!s) throw new Error(`taieturi: scena ${nume} nu e în ${baza.din || baza.voce}`);
    const k = baza.sc.indexOf(s), pana = k + 1 < baza.sc.length ? baza.sc[k + 1].at : s.at + 1;
    return { ...s, ...(o.at != null ? { at: o.at } : {}), a: { ...(s.a || {}), ...(o.a || {}) }, h: o.h !== undefined ? o.h : s.h, ...(o.aduna ? { aduna: true, pana } : {}) };
  });
  const out = {};
  const fa = (en, x) => ({ ...x, ...(en ? { pret: PRET_EN, sus: true, lansare: null } : { lansare: LANSARE }) });
  for (const [id, z] of Object.entries(T)) {
    const din = id.split("-")[1];
    for (const en of [false, true]) {
      const baza = CLIPURI[en ? `${din}-en` : din], d = en ? z.en : z.ro;
      const sc = scene(baza, d.sc).map((s) => (s.s === "final" ? { ...s, a: fa(en, s.a) } : s));
      out[en ? `${id}-en` : id] = {
        ...baza, sc, taie: d.p, voceFinal: en ? VOCE_FINAL : undefined,
        out: en ? `scurte/en/fulger-${id.split("-")[0]}-${NUME_EN[din]}.mp4` : `scurte/ro/fulger-${id}.mp4`,
      };
    }
  }
  for (const [din, z] of Object.entries(B)) {
    for (const [k, en] of [[0, false], [1, true]]) {
      const baza = CLIPURI[en ? `${din}-en` : din];
      const ov = z.h ? { h: z.h[k] } : {};
      const sc = scene(baza, [[z.sc, ov], ["final"]]).map((s) => (s.s === "final" ? { ...s, a: { ...s.a, card: z.card[k], lansare: null, linie: null, pret: null } } : s));
      out[en ? `b6-${din}-en` : `b6-${din}`] = {
        ...baza, sc, taie: z.p, dur: 6,
        out: en ? `scurte/en/fulger-b6-${NUME_EN[din]}.mp4` : `scurte/ro/fulger-b6-${din}.mp4`,
      };
    }
  }
  // ── poveștile englezești întregi, cu finalul refăcut: toată vocea, doar prețul vechi („Twenty-five lei a month, about six dollars…”)
  // se înlocuiește cu voceFinal și cardul „$5.99 A MONTH”, fără rândul de lansare. Ies în aceleași fișiere (en/fulger-story-*.mp4).
  // Forgetting și Morning lasă afară propozițiile cu „only” (și scenele lor): Forgetting P20–P21, Morning P25–P27.
  const fs = require("fs");
  const FARA = { uitatul: { p: ["P20", "P21"], sc: ["u_ales"] }, dimineata: { p: ["P25", "P26", "P27"], sc: ["alege", "i_restul"] } };
  for (const din of Object.keys(NUME_EN)) {
    const id = `${din}-en`, baza = CLIPURI[id], f = FARA[din] || { p: [], sc: [] };
    const w = JSON.parse(fs.readFileSync(`${__dirname}/${baza.cuvinte}`, "utf8"));
    const n = 1 + w.filter((x, i) => /[.?!]["”]?$/.test(x.w) && i + 1 < w.length).length;
    const taie = Array.from({ length: n }, (_, k) => `P${String(k).padStart(2, "0")}`).filter((x) => !f.p.includes(x));
    taie[taie.length - 1] = "pret";
    const sc = baza.sc.filter((s) => !f.sc.includes(s.s)).map((s) => (s.s === "final" ? { ...s, a: fa(true, s.a) } : s));
    out[id] = { ...baza, sc, taie, voceFinal: VOCE_FINAL, hold: 3 };
  }
  return out;
};

// Seria educativă: „Pe înțeles” (română, vocea Riko) și „In Plain English” (engleză, vocea Nick), EP-01..EP-07.
// Scripturile și tabelele de scene sunt în SCRIPTURI-scurte-ro.md și SCRIPTURI-scurte-en.md, secțiunea D.
// Fiecare episod e scris o dată, pentru ambele limbi: S(ro, en) alege valoarea limbii. Indicii sunt cuvintele din
// lectii/epNN-<limba>-cuvinte.json. Toate scenele folosesc scena generică „L” din poveste2.html (desenele sunt în DR),
// iar cardul final vine după voce, fără preț: „Salvează-l pentru când ai nevoie.” / „Save this for when you need it.”
// Clipurile au eticheta seriei sus, pe tot clipul (c.serie), și subtitrare până la ultimul cuvânt (c.lectie).
const fs = require("fs");

module.exports = (r, l) => {
  const out = {};
  const NUME = { ro: ["anaf", "factura", "chirie", "client", "termen", "dimineata", "colet"], en: ["irs", "bill", "lease", "client", "deadlines", "morning", "package"] };
  const TEMA = ["albastru", "portocaliu", "roz", "alb", "mov", "verde", "albastru"];
  const EP = [ep01, ep02, ep03, ep04, ep05, ep06, ep07];
  for (const lang of ["ro", "en"]) {
    EP.forEach((f, k) => {
      const nr = String(k + 1).padStart(2, "0"), id = `ep${nr}-${lang}`;
      const cuvinte = `lectii/${id}-cuvinte.json`;
      const n = JSON.parse(fs.readFileSync(`${__dirname}/${cuvinte}`, "utf8")).length;
      const S = (ro, en) => (lang === "ro" ? ro : en);
      const sc = f(S, lang).filter(Boolean);
      sc.push({ at: n, s: "final", a: { card: S("Salvează-l pentru când ai nevoie.", "Save this for when you need it.") } });
      out[id] = {
        voce: `lectii/${id}.mp3`, cuvinte, lectie: true, tema: TEMA[k], marcaj: TEMA[k] === "alb",
        serie: S(`PE ÎNȚELES · EP. ${k + 1}`, `IN PLAIN ENGLISH · EP. ${k + 1}`),
        out: lang === "ro" ? `lectii/ro/fulger-pe-intelese-${nr}-${NUME.ro[k]}.mp4` : `lectii/en/fulger-plain-english-${nr}-${NUME.en[k]}.mp4`,
        sc,
      };
    });
  }
  return out;

  // desene des folosite
  function om2(x, y, h = 150) { return { d: ["om", h], x, y, fx: "viz" }; }

  // EP-01 · Scrisoarea de la ANAF / The IRS letter · Albastru Electric
  function ep01(S, lang) {
    const doc = (hi) => ({ d: ["doc", 250, S([["CINE · CE CERE", 70], ["", 92], ["SUMA · TERMEN", 60], ["", 80], ["CONTESTAȚIE", 55]], [["WHAT · BY WHEN", 60], ["", 92], ["", 80], ["HOW TO RESPOND", 55]]), S("", "CP__"), S("DECIZIE", "NOTICE")], x: 50, y: 318, fx: "viz", hi });
    return [
      { at: 0, s: "L", h: S([["O scrisoare de la", 0], [` ${r("ANAF?")}`, 6]], [["A letter from", 0], [` ${r("the IRS?")}`, 4]]),
        a: { el: [om2(130, 360), { d: ["plicMare", 160], x: 270, y: 340, fx: "cade", rot: -6, i: S(3, 2) }] } },
      { at: S(14, 8), s: "L", h: S([["Caută", 14], [` ${l("trei lucruri.")}`, 15]], [["Look for", 8], [` ${l("three things.")}`, 10]]),
        a: { el: [{ d: ["pasiN", 3], x: 131, y: 350, fx: "viz", seqDoar: true, seq: [[0, S(15, 10)], [1, -0.9], [2, -1.2]] }] } },
      { at: S(17, 12), s: "L", h: S([["Cine îți scrie.", 18], [`<br>${l("Ce cere.")}`, 22]], [["The", 13], [` ${l("notice number.")}`, 14]]),
        a: { n: 1, el: [doc(S([[0, 18]], [[0, 18]])), { d: ["tag", S("SUS, ÎN TITLU", "TOP OR BOTTOM RIGHT"), "#EDEDE6", "#161614", 14], x: S(320, 312), y: 330, i: S(29, 20) }] } },
      { at: S(32, 32), s: "L", h: S([["Suma.", 33], [` ${l("Termenul.")}`, 35]], [["What.", 33], [` ${l("By when.")}`, 38]]),
        a: { n: 2, el: [doc(S([[0, -0.01], [2, 33]], [[0, -0.01], [1, 33]])), { d: ["cal", 160, S("NOTEAZĂ", "WRITE IT DOWN"), 17], x: 335, y: 360, i: S(36, 40) }] } },
      { at: S(43, 44), s: "L", h: S([["Nu ești de acord?", 44], [`<br>${l("Scrie unde și până când.")}`, 53]], [["Disagree?", 45], [`<br>${l("It says how.")}`, 51]]),
        a: { n: 3, el: [doc(S([[0, -0.01], [2, -0.01], [4, 58]], [[0, -0.01], [1, -0.01], [4, 55]])), { d: ["sageataD", 60], x: 305, y: 486, fx: "viz", i: S(58, 55) },
          { d: ["tag", S("UNDE · PÂNĂ CÂND", "HOW TO RESPOND"), "#EDEDE6", "#161614", 14], x: 370, y: 482, i: S(59, 56) }] } },
      lang === "en" && { at: 58, s: "L", h: [["Mail first.", 65], [` ${r("Not a text.")}`, 69]],
        a: { el: [{ d: ["cutie", 120], x: 100, y: 330, fx: "viz" }, { d: ["plicMare", 90], x: 126, y: 300, rot: -8, fx: "cade", i: 65 }, { d: ["tel", 100], x: 340, y: 320, i: 69, taie: 70 }] } },
      { at: S(63, 72), s: "L", h: S([["O poză.", 68], [` ${l("Pe înțeles.")}`, 75]], [["One photo.", 75], [` ${l("Plain English.")}`, 83]]),
        a: { el: [{ d: ["chat", 320, [{ foto: 1 }, { f: 3 }, { btn: S("Pun memento?", "Set a reminder?") }]], x: 110, y: 250, fx: "viz", seqDoar: true, seq: [[0, S(68, 75)], [1, S(72, 79)], [2, S(78, 86)]] }] } },
      { at: S(85, 91), s: "L", h: S([["Pentru decizii:", 85], [` ${l("contabilul.")}`, 89]], [["Big decisions:", 91], [` ${l("your tax pro.")}`, 96]]),
        a: { el: [om2(140, 350), { d: ["om", 150, "#9a9a92"], x: 330, y: 350, i: S(89, 97) }, { d: ["tag", S("CONTABILUL", "TAX PRO"), "#EDEDE6", "#161614", 15], x: S(300, 318), y: 312, i: S(89, 97), fara: 1 }] } },
    ];
  }

  // EP-02 · Factura la curent / The electric bill · Portocaliu Foc
  function ep02(S) {
    const fac = (hi, x = 150) => ({ d: ["doc", 240, S([["PERIOADA", 70], ["INDEX", 60], ["SCADENȚĂ", 50], ["TOTAL", 40]], [["BILLING PERIOD", 60], ["METER READING", 50], ["DUE DATE", 50], ["TOTAL", 40]]), "", S("FACTURĂ", "BILL")], x, y: 330, fx: "viz", hi });
    return [
      { at: 0, s: "L", h: S([["Factura a ieșit", 0], [` ${r("mai mare?")}`, 5]], [["The bill came in", 0], [` ${r("higher?")}`, 5]]),
        a: { el: [fac([[3, S(6, 5), "#FF5A4A"]]), { d: ["sageata", 64], x: 410, y: 340, i: S(6, 5) }] } },
      { at: S(10, 9), s: "L", h: S([["Uită-te la", 10], [` ${l("trei rânduri.")}`, 12]], [["Check", 9], [` ${l("three lines.")}`, 10]]),
        a: { el: [fac([[0, -0.3], [1, -0.55], [2, -0.8]])] } },
      { at: S(14, 12), s: "L", h: S([[l("Perioada."), 15]], [[l("Billing period."), 14]]),
        a: { n: 1, el: [fac([[0, S(15, 14)]], 40), { d: ["cal", 170, S("CÂTE ZILE?", "HOW MANY DAYS?")], x: 320, y: 350, i: S(16, 16) }] } },
      { at: S(29, 25), s: "L", h: S([["Indexul:", 30], [`<br>citit sau ${r("estimat?")}`, 36]], [["Actual or", 34], [` ${r("estimated?")}`, 36]]),
        a: { n: 2, el: [{ d: ["contor", 150], x: 80, y: 330, fx: "viz" }, { d: ["dublu", S("ESTIMAT", "ESTIMATED"), S("CITIT", "ACTUAL")], x: 280, y: 400, i: S(38, 36), flip: S(45, 43) }] } },
      { at: S(51, 48), s: "L", h: S([["Scadența.", 52], [`<br>${l("Memento înainte.")}`, 53]], [["Due date.", 50], [`<br>${l("Remind early.")}`, 52]]),
        a: { n: 3, el: [{ d: ["cal", 190, S("SCADENȚĂ", "DUE DATE"), 19, 16], x: 60, y: 330, fx: "viz" }, { d: ["clop", 90], x: 350, y: 340, i: S(55, 54), suna: S(57, 56) },
          { d: ["tag", S("CU CÂTEVA ZILE ÎNAINTE", "A FEW DAYS BEFORE"), "#EDEDE6", "#161614", 13], x: S(290, 310), y: 460, i: S(59, 58) }] } },
      { at: S(65, 63), s: "L", h: S([["O poză.", 72], [` ${l("Pe scurt.")}`, 79]], [["One photo.", 72], [` ${l("The short version.")}`, 75]]),
        a: { el: [{ d: ["chat", 320, [{ foto: 1 }, { f: 3 }]], x: 110, y: 280, fx: "viz", seqDoar: true, seq: [[0, S(72, 72)], [1, S(75, 75)]] }] } },
    ];
  }

  // EP-03 · Contractul de închiriere / The lease · Roz Electrizant
  function ep03(S) {
    return [
      { at: 0, s: "L", h: S([["Semnezi un", 0], [` ${r("contract?")}`, 2]], [["Signing a", 0], [` ${r("lease?")}`, 4]]),
        a: { el: [{ d: ["casa", 150], x: 60, y: 340, fx: "viz" }, { d: ["cheie", 80], x: 95, y: 300, i: S(2, 4) },
          { d: ["doc", 170, [["", 80], ["", 92], ["", 60], ["", 70]], "", S("CONTRACT", "LEASE")], x: 290, y: 320, rot: 4, i: S(2, 4) }, { d: ["pix", 120], x: 310, y: 500, i: S(3, 4), fara: 1 }] } },
      { at: S(5, 5), s: "L", h: S([["Citește întâi", 5], [` ${l("patru lucruri.")}`, 7]], [["Read", 5], [` ${l("four things.")}`, 6]]),
        a: { el: [{ d: ["pasiN", 4], x: 81, y: 360, fx: "viz", seqDoar: true, seq: [[0, S(7, 6)], [1, -0.8], [2, -1.1], [3, -1.4]] }] } },
      { at: S(9, 9), s: "L", h: S([["Cât stai.", 10], [`<br>${l("Cum pleci.")}`, 13]], [["How long.", 10], [`<br>${l("How you leave.")}`, 12]]),
        a: { n: 1, el: [{ d: ["usa", 110, 1], x: 100, y: 320, fx: "viz" }, { d: ["cal", 180, S("30 DE ZILE?", "30 DAYS?"), 20], x: 280, y: 350, i: S(15, 18) }] } },
      { at: S(22, 25), s: "L", h: S([["Garanția.", 23], [`<br>${l("Când o primești.")}`, 27]], [["The deposit.", 27], [`<br>${l("When it's back.")}`, 32]]),
        a: { n: 2, el: [{ d: ["pusculita", 200, S("GARANȚIE", "DEPOSIT")], x: 170, y: 340, i: S(23, 27) }, { d: ["tag", S("ÎNAPOI CÂND?", "BACK WHEN?"), "#EDEDE6", "#161614", 15], x: 350, y: 320, rot: 5, i: S(29, 34) }] } },
      { at: S(31, 37), s: "L", h: S([["Cine plătește", 32], [` ${l("ce.")}`, 34]], [["Who pays", 38], [` ${l("what.")}`, 41]]),
        a: { n: 3, el: [[S("ÎNTREȚINERE", "UTILITIES"), 150, 340, -3, S(35, 42)], [S("REPARAȚII", "REPAIRS"), 210, 405, 2, S(36, 43)], [S("INTERNET", "INTERNET"), 170, 470, -2, S(37, 44)]].map(([s, x, y, rot, i]) => ({ d: ["tag", s, "#EDEDE6", "#161614", 24], x, y, rot, i })) } },
      { at: S(38, 45), s: "L", h: S([["Poate", 42], [` ${r("crește?")}`, 43]], [["Can it", 51], [` ${r("go up?")}`, 52]]),
        a: { n: 4, el: [{ d: ["tag", S("CHIRIA", "RENT"), "#EDEDE6", "#161614", 34], x: 130, y: 420, fx: "viz" }, { d: ["sageata", 80], x: 340, y: 340, i: S(43, 52) }] } },
      { at: S(45, 54), s: "L", h: S([["Prima zi:", 47], [` ${l("poze.")}`, 50]], [["Move-in day:", 56], [` ${l("photos.")}`, 59]]),
        a: { el: [{ d: ["aparat", 140], x: 50, y: 370, i: S(49, 58) }, ...[[230, 320], [350, 320], [290, 430]].map(([x, y], k) => ({ d: ["camera", 96], x, y, i: S([50, 51, 52][k], [59, 61, 62][k]) }))] } },
      { at: S(53, 63), s: "L", h: S([["O a doua", 56], [` ${l("părere.")}`, 57]], [["A second", 65], [` ${l("opinion.")}`, 66]]),
        a: { el: [{ d: ["chat", 320, [{ foto: 1 }, { f: 3 }]], x: 110, y: 280, fx: "viz", seqDoar: true, seq: [[0, S(59, 67)], [1, S(66, 75)]], hi: [[1, S(77, 87), "#FFFFFF"]] }] } },
      { at: S(79, 89), s: "L", h: S([["Nu e avocat.", 79], [`<br>${l("Îți spune ce să întrebi.")}`, 83]], [["Not a lawyer.", 89], [`<br>${l("What to ask.")}`, 97]]),
        a: { el: [om2(140, 350), { d: ["om", 150, "#55534c"], x: 330, y: 350, fx: "viz" }, { d: ["tag", S("AVOCAT", "LAWYER"), "#3a3935", "#b8b8b0", 14], x: 320, y: 315, fx: "viz" }, { d: ["intrebare", 46], x: 205, y: 320, i: S(87, 99) }] } },
    ];
  }

  // EP-04 · Clientul care n-a plătit / The client who hasn't paid · Alb Pur (cu marcaj)
  function ep04(S) {
    const t = (s) => `<span class="et" style="font-size:12px;background:#161614;color:#EDEDE6">${s}</span>`;
    const rows = [S("Bună ziua,", "Hi there,"), S(`${t("FACTURA")}${t("SUMA")}${t("SCADENȚA")}`, `${t("INVOICE")}${t("AMOUNT")}${t("DUE DATE")}`),
      S(`<span>Puteți plăti până <span class="rw" style="border-radius:5px;padding:0 4px">vineri</span>?</span>`, `<span>Could you pay by <span class="rw" style="border-radius:5px;padding:0 4px">Friday</span>?</span>`),
      S("Dacă e o problemă, spuneți-mi.", "If something's wrong, let me know.")];
    const MK = "#FFE14D"; // cu tema albă, marcajul pe hârtia albă e galben
    const msg = (seq, hi) => ({ d: ["mesaj", 350, rows], x: 95, y: 320, fx: "viz", seqDoar: true, seq, hi });
    return [
      { at: 0, s: "L", h: S([["Clientul", 0], [` ${r("n-a plătit?")}`, 1]], [["A client", 0], [` ${r("hasn't paid?")}`, 2]]),
        a: { el: [{ d: ["mesaj", 350, []], x: 95, y: 320, fx: "viz", cu: [0, 16] }] } },
      { at: S(9, 12), s: "L", h: S([["Patru", 9], [` ${l("bucăți.")}`, 10]], [["Four", 12], [` ${l("parts.")}`, 13]]),
        a: { el: [{ d: ["pasiN", 4], x: 81, y: 360, fx: "viz", seqDoar: true, seq: [[0, S(9, 12)], [1, -0.6], [2, -0.9], [3, -1.2]] }] } },
      { at: S(14, 17), s: "L", h: S([[l("Salut."), 16]], [[l("Hello."), 20]]), a: { n: 1, el: [msg([[0, S(16, 19)]])] } },
      { at: S(18, 21), s: "L", h: S([["Faptul.", 19], [`<br>${l("Fără reproș.")}`, 20]], [["The facts.", 22], [`<br>${l("No blame.")}`, 24]]), a: { n: 2, el: [msg([[0, -0.01], [1, S(22, 27)]])] } },
      { at: S(26, 33), s: "L", h: S([["Ce ceri.", 27], [`<br>${l("Cu o dată.")}`, 29]], [["What you need.", 34], [`<br>${l("A date.")}`, 37]]), a: { n: 3, el: [msg([[0, -0.01], [1, -0.01], [2, S(28, 36)]], [[0, S(35, 42), MK]])] } },
      { at: S(37, 44), s: "L", h: S([["O ușă", 38], [` ${l("deschisă.")}`, 40]], [["An open", 45], [` ${l("door.")}`, 47]]),
        a: { n: 4, el: [msg([[0, -0.01], [1, -0.01], [2, -0.01], [3, S(41, 48)]], [[0, -0.01, MK]]), { d: ["usa", 50, 1], x: 462, y: 400, i: S(39, 46) }] } },
      { at: S(47, 55), s: "L", h: S([[r("Fără scuze."), 47], [` ${r("Fără amenințări.")}`, 49]], [[r("No apologizing."), 55], [` ${r("No threats.")}`, 57]]),
        a: { el: [{ d: ["tag", S("SCUZE", "SORRY"), "#EDEDE6", "#161614", 30], x: 110, y: 350, rot: -4, i: S(47, 55), taie: S(48, 56) }, { d: ["tag", S("AMENINȚĂRI", "THREATS"), "#EDEDE6", "#161614", 30], x: S(230, 260), y: 440, rot: 3, i: S(49, 57), taie: S(50, 58) }] } },
      { at: S(51, 59), s: "L", h: S([[l("Gata scris."), 65], [" Pe tonul tău.", 67]], [[l("Ready to send."), 74], [" Your tone.", 77]]),
        a: { el: [{ d: ["chat", 340, [{ u: S("Scrie-i clientului că factura nu e plătită. Politicos.", "Help me remind a client about an unpaid invoice. Politely.") },
          { ft: S("Bună ziua, revin legat de factura trimisă. Puteți să o plătiți până vineri? Dacă e vreo problemă, spuneți-mi.", "Hi there, just following up on the invoice I sent. Could you pay it by Friday? If something's wrong, let me know.") }]],
          x: 100, y: 250, fx: "viz", seqDoar: true, seq: [[0, S(55, 64)], [1, S(62, 69)]] }] } },
      { at: S(70, 80), s: "L", h: S([[l("Tu"), 70], [" îl trimiți.", 73]], [[l("You"), 80], [" send it.", 84]]),
        a: { el: [{ d: ["mesajC", 300, 3, S("CLIENT", "CLIENT")], x: 120, y: 300, fx: "viz" }, { d: ["tag", S("Trimite", "Send"), "#EDEDE6", "#161614", 18], x: 330, y: 440, i: S(72, 82) }, { d: ["deget", 64], x: 380, y: 458, fx: "up", i: S(74, 85) }] } },
    ];
  }

  // EP-05 · Cum nu mai uiți un termen / Stop missing deadlines · Mov Cyber
  function ep05(S) {
    const bil = [[60, 330, -8], [400, 320, 6], [80, 460, 5], [390, 450, -6], [235, 300, 3]];
    return [
      { at: 0, s: "L", h: S([["Cum nu mai", 0], [` ${r("uiți?")}`, 3]], [[r("Stop missing"), 3], [" deadlines.", 5]]),
        a: { el: [{ d: ["cal", 220, S("TERMEN", "DEADLINE"), 12], x: 160, y: 320, fx: "viz", hi: [[0, S(5, 5), "#FF5A4A"]] }] } },
      { at: S(6, 6), s: "L", h: S([["Trei", 6], [` ${l("reguli.")}`, 7]], [["Three", 6], [` ${l("rules.")}`, 7]]),
        a: { el: [{ d: ["pasiN", 3], x: 131, y: 360, fx: "viz", seqDoar: true, seq: [[0, S(6, 6)], [1, -0.35], [2, -0.6]] }] } },
      { at: S(8, 8), s: "L", h: S([["Notezi", 10], [` ${l("pe loc.")}`, 12]], [["Write it", 9], [` ${l("now.")}`, 13]]),
        a: { n: 1, el: [{ d: ["notita", 130], x: 140, y: 350, fx: "viz" }, { d: ["mana", 90], x: 270, y: 330, fx: "up", i: S(10, 9) }, { d: ["tag", S("NU DISEARĂ", "NOT TONIGHT"), "#EDEDE6", "#161614", 18], x: 300, y: 470, i: S(18, 18), taie: S(19, 19) }] } },
      { at: S(20, 20), s: "L", h: S([["Memento", 21], [` ${l("înainte.")}`, 27]], [["Remind", 21], [` ${l("early.")}`, 27]]),
        a: { n: 2, el: [{ d: ["cal", 200, S("TERMEN", "DEADLINE"), 19, 16], x: 60, y: 330, fx: "viz" }, { d: ["clop", 90], x: 350, y: 340, i: S(21, 23), suna: S(25, 25) },
          { d: ["tag", S("CU CÂTEVA ZILE ÎNAINTE", "A FEW DAYS BEFORE"), "#EDEDE6", "#161614", 13], x: S(290, 310), y: 460, i: S(26, 26) }] } },
      { at: S(32, 32), s: "L", h: S([["Un singur", 34], [` ${l("loc.")}`, 36]], [["One", 37], [` ${l("place.")}`, 38]]),
        a: { n: 3, el: bil.map(([x, y, rot], k) => ({ d: ["notita", 70], x, y, rot, i: S(33, 33), fara: k > 0, muta: [S(39, 41), 235 - x, 400 - y, k * 0.08] })).concat([{ d: ["lista", 90], x: 225, y: 380, i: S(40, 43) }]) } },
      { at: S(41, 44), s: "L", h: S([["RCA.", 41], [" ITP.", 42], [` ${l("Factură.")}`, 44]], [["Registration.", 45], [" Insurance.", 47], [` ${l("Bills.")}`, 49]]),
        a: { el: [{ d: ["masina", 220], x: 160, y: 440, fx: "viz" }, ...[[S("RCA", "REGISTRATION"), S(100, 60), 320, S(41, 45)], [S("ITP", "INSURANCE"), S(250, 270), 320, S(42, 47)], [S("FACTURĂ", "BILL"), S(90, 80), 378, S(44, 49)], [S("PROGRAMARE", "APPOINTMENT"), S(250, 220), 378, S(46, 51)]].map(([s, x, y, i]) => ({ d: ["tag", s, "#EDEDE6", "#161614", 18], x, y, i }))] } },
      { at: S(47, 52), s: "L", h: S([["Spui", 49], [` ${l("o dată.")}`, 51]], [["Say it", 56], [` ${l("once.")}`, 57]]),
        a: { el: [{ d: ["chat", 330, [{ u: S("Amintește-mi pe 20, la 9, de RCA.", "Remind me on the 20th at 9 about my registration.") }, { ft: S("Gata. Pe 20, la 9, îți scriu.", "Done. I'll message you on the 20th at 9.") }]],
          x: 105, y: 300, fx: "viz", seqDoar: true, seq: [[0, S(51, 57)], [1, S(57, 66)]] }] } },
      { at: S(58, 67), s: "L", h: S([["Pe 20, la 9:", 59], [` ${l("îți scrie.")}`, 63]], [["On the 20th at 9:", 68], [` ${l("it messages you.")}`, 73]]),
        a: { el: [{ d: ["txt", S("20 · 09:00", "20TH · 9:00 AM"), 40, "#EDEDE6", 400], x: 70, y: 320, fx: "viz" }, { d: ["notif", true], x: 180, y: 410, i: S(63, 73) }, { d: ["clop", 70], x: 380, y: 400, i: S(63, 73), suna: S(64, 74), fara: 1 }] } },
      { at: S(65, 76), s: "L", h: S([["Cu până la", 69], [` ${l("60 de zile")} înainte.`, 72]], [["Up to", 80], [` ${l("60 days")} ahead.`, 82]]),
        a: { el: [{ d: ["cal", 170, S("60 DE ZILE", "60 DAYS"), 26], x: 185, y: 330, fx: "viz" }, { d: ["tag", S("PÂNĂ LA 60 DE ZILE", "UP TO 60 DAYS AHEAD"), "#EDEDE6", "#161614", 20], x: S(160, 140), y: 500, i: S(72, 82) }] } },
    ];
  }

  // EP-06 · Dimineața se pregătește de seara / A calmer morning starts the night before · Verde Neon
  function ep06(S) {
    return [
      { at: 0, s: "L", h: S([["O dimineață mai", 0], [` ${l("liniștită?")}`, 4]], [["A", 0], [` ${l("calmer")} morning?`, 2]]),
        a: { el: [{ d: ["fereastra", 130], x: 110, y: 330, fx: "viz" }, { d: ["lampa", 80], x: 340, y: 360, i: S(2, 2) }] } },
      { at: S(5, 4), s: "L", h: S([["De cu", 6], [` ${l("seară.")}`, 8]], [["The night", 8], [` ${l("before.")}`, 9]]),
        a: { el: [{ d: ["ceas", 170, 270, 0], x: 185, y: 330, fx: "viz" }, { d: ["luna", 46], x: 390, y: 320, i: S(8, 8) }] } },
      { at: S(12, 14), s: "L", h: S([[l("Calendarul."), 15]], [[l("The calendar."), 17]]),
        a: { n: 1, el: [{ d: ["cal", 220, S("MÂINE", "TOMORROW"), 9], x: 160, y: 330, fx: "viz", hi: [[0, S(17, 19)]] }] } },
      { at: S(19, 20), s: "L", h: S([["Un singur", 21], [` ${l("lucru.")}`, 22]], [["Just", 21], [` ${l("one thing.")}`, 22]]),
        a: { n: 2, el: [{ d: ["doc", 240, [["", 80], ["", 70], ["", 90], ["", 60], ["", 75]], "", S("MÂINE", "TOMORROW")], x: 70, y: 320, fx: "viz", hi: [[2, S(22, 23)]] }, { d: ["tag", S("DOAR UNUL", "JUST ONE"), "#EDEDE6", "#161614", 18], x: 345, y: 420, rot: 4, i: S(27, 30) }] } },
      { at: S(29, 32), s: "L", h: S([["Pregătit", 30], [` ${l("de acum.")}`, 32]], [["Ready", 33], [` ${l("now.")}`, 42]]),
        a: { n: 3, el: [{ d: ["usa", 110, 0], x: 390, y: 320, fx: "viz" }, { d: ["hartie", "", 64], x: 80, y: 410, i: S(39, 44) }, { d: ["incarcator", 70], x: 180, y: 420, i: S(40, 45) }, { d: ["chei", 70], x: 280, y: 420, i: S(41, 46) }] } },
      { at: S(42, 47), s: "L", h: S([["„Ce am", 51], [` ${l("mâine?”")}`, 53]], [["“What do I have", 56], [` ${l("tomorrow?”")}`, 60]]),
        a: { el: [{ d: ["chat", 320, [{ u: S("Ce am mâine?", "What do I have tomorrow?") }, { f: 3 }]], x: 110, y: 290, fx: "viz", seqDoar: true, seq: [[0, S(51, 56)], [1, S(54, 61)]] },
          { d: ["tag", S("DIN CALENDARUL TĂU", "FROM YOUR CALENDAR"), "#EDEDE6", "#161614", 14], x: S(180, 170), y: 480, i: S(58, 67) }] } },
      { at: S(61, 71), s: "L", h: S([["Îți", 66], [` ${l("amintește.")}`, 69]], [["It", 75], [` ${l("reminds you.")}`, 78]]),
        a: { el: [{ d: ["clop", 120], x: 210, y: 350, i: S(61, 71), suna: S(69, 78) }] } },
      { at: S(70, 80), s: "x_restul", a: { t1: S(71, 82), ok: S(72, 83) }, h: S([["Restul poate", 70], [` ${l("aștepta.")}`, 72]], [["The rest can", 80], [` ${l("wait.")}`, 83]]) },
    ];
  }

  // EP-07 · SMS-ul cu coletul / The package text · Albastru Electric
  function ep07(S, lang) {
    const sms = (hi, extra = {}, w = 230) => ({ d: ["sms", w, S("Coletul tău e blocat. Plătește taxa:", "Your package is on hold. Pay the fee:"), S("c0let-1nf0.xx/taxa", "pack4ge-1nf0.xx/fee")], x: 270 - w / 2, y: 250, fx: "viz", hi, ...extra });
    return [
      { at: 0, s: "L", h: S([["Colet", 7], [` ${r("blocat?")}`, 8]], [["Package", 5], [` ${r("on hold?")}`, 7]]), a: { el: [{ ...sms([]), fx: "up" }] } },
      { at: S(16, 16), s: "L", h: S([["Trei semne de", 17], [` ${r("țeapă.")}`, 20]], [["Three", 18], [` ${r("scam signs.")}`, 19]]),
        a: { el: [{ d: ["pasiN", 3], x: 131, y: 360, fx: "viz", seqDoar: true, seq: [[0, S(17, 18)], [1, -0.4], [2, -0.7]] }] } },
      { at: S(21, 23), s: "L", h: S([["Un link", 22], [` ${r("ciudat.")}`, 25]], [["A", 23], [` ${r("weird link.")}`, 24]]), a: { n: 1, el: [{ ...sms([[0, S(22, 24), "rgba(255,90,74,.4)"]], {}, 210), y: 312 }] } },
      { at: S(27, 28), s: "L", h: S([[r("Grabă."), 27]], [[r("A rush."), 29]]),
        a: { n: 2, el: [{ d: ["icon", "clepsidra"], x: 160, y: 380, fx: "viz" }, { d: ["tag", S("AZI", "TODAY"), "#FF5A4A", "#161614", 34], x: 270, y: 390, i: S(28, 30) }] } },
      { at: S(32, 36), s: "L", h: S([["O plată", 34], [` ${r("mică.")}`, 35]], [["A", 37], [` ${r("small fee.")}`, 38]]),
        a: { n: 3, el: [{ d: ["cardB", 180], x: 70, y: 370, i: S(37, 42) }, { d: ["tag", S("0,99", "$0.99"), "#EDEDE6", "#161614", 32], x: 320, y: 390, rot: -4, i: S(35, 38) }] } },
      { at: S(39, 44), s: "L", h: S([[r("Nu apăsa."), 39]], [[r("Don't tap."), 44]]),
        a: { el: [sms([[0, -0.01, "rgba(255,90,74,.4)"]]), { d: ["deget", 60], x: 232, y: 396, fx: "up", i: S(40, 45) }, { d: ["tag", "STOP", "#FF5A4A", "#161614", 22], x: 400, y: 330, i: S(41, 46) }] } },
      { at: S(43, 48), s: "L", h: S([["Verifici", 43], [` ${l("tu,")} în aplicație.`, 47]], [["Check", 48], [` ${l("yourself.")}`, 50]]),
        a: { el: [{ d: ["tel", 110], x: 80, y: 300, fx: "viz" }, { d: ["colet", 70], x: 100, y: 380, i: S(47, 53) }, { d: ["bara2", 250, S("adresa scrisă de tine", "an address you type")], x: 240, y: 420, i: S(51, 58) }] } },
      { at: S(56, 63), s: "L", h: S([["Codul:", 57], [` ${l("nimănui.")}`, 59]], [["The code:", 63], [` ${l("nobody.")}`, 66]]),
        a: { el: [{ d: ["cod6", 300], x: 120, y: 380, i: S(60, 66) }, { d: ["tag", "SMS", "#EDEDE6", "#161614", 15], x: 240, y: 330, i: S(62, 69) }] } },
      { at: S(64, 71), s: "L", h: S([["Ai dat cardul?", 64], [`<br>${l("Suni la bancă.")}`, 70]], [["Entered your card?", 71], [`<br>${l("Call your bank.")}`, 77]]),
        a: { el: [{ d: ["cardB", 150], x: 70, y: 380, fx: "viz" }, { d: ["sageataD", 70], x: 240, y: 410, fx: "viz", i: S(70, 77) }, { d: ["icon", "telefon"], x: 330, y: 380, i: S(70, 77) }, { d: ["tag", S("BANCA", "BANK"), "#EDEDE6", "#161614", 15], x: 330, y: 456, i: S(73, 79), fara: 1 }] } },
      { at: S(74, 81), s: "L", h: S([["O captură.", 80], [` ${l("Fulger îți spune.")}`, 84]], [["One screenshot.", 85], [` ${l("Fulger tells you.")}`, 90]]),
        a: { el: [{ d: ["chat", 320, [{ foto: 2 }, { f: 3 }]], x: 110, y: 280, fx: "viz", seqDoar: true, seq: [[0, S(80, 85)], [1, S(85, 91)]], hi: [[0, S(90, 95), "#FF5A4A"], [1, S(91, 96), "#FF5A4A"]] }] } },
      { at: S(92, 97), s: "L", h: S([["Raportezi la", 97], [` ${l("1911.")}`, 99]], [["Forward to", 99], [` ${l("7726.")}`, 103]]),
        a: { el: lang === "ro" ? [{ d: ["tag", "1911", "#EDEDE6", "#161614", 60], x: 165, y: 360, i: 99 }]
          : [{ d: ["tag", "7726", "#EDEDE6", "#161614", 54], x: 175, y: 330, i: 103 }, { d: ["tag", "ReportFraud.ftc.gov", "#EDEDE6", "#161614", 22], x: 140, y: 450, i: 111 }] } },
    ];
  }
};

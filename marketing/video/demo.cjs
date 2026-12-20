// Demo-urile DM-01..DM-07: o funcție a aplicației în 15–25 s, în română (Riko) și în engleză (Nick).
// Scripturile și tabelele de scene sunt în SCRIPTURI-scurte-ro.md și SCRIPTURI-scurte-en.md, secțiunea E.
// Structura: 0–1,5 s degetul apasă pe ecranul aplicației, fără voce (c.off = 1,5); apoi vocea și bulele; la final
// prețul în voce și cardul cu preț (RO: 25 LEI / LUNĂ și rândul de lansare; EN: $5.99 A MONTH, fără rând de lansare).
// Indicii sunt cuvintele din demo/dmNN-<limba>-cuvinte.json. Desenele (app, setari, blocat, apel, teSuna, plan, comp) sunt în DR, în poveste2.html.
// Etichetele din aplicație sunt cele reale (src/app/(telefon)/fulger): Conexiuni / Connections, Personalizează › Învață cum vorbești /
// Your style › Learns how you talk, Fulger te sună / Fulger calls you, Respinge / Decline, Răspunde / Answer.
module.exports = (r, l) => {
  const out = {};
  const NUME = ["poza", "vocal", "memento", "mail", "ca-tine", "apel", "pro"];
  const NUME_EN = ["photo", "voice", "reminder", "email", "like-you", "calls", "pro"];
  const TEMA = ["albastru", "roz", "mov", "portocaliu", "alb", "albastru", "verde"];
  const DM = [dm01, dm02, dm03, dm04, dm05, dm06, dm07];
  const LANSARE = "preț de lansare, până pe 31 ianuarie 2027";
  // ecranul aplicației: 330 x 300, la (105, 246). Butoanele (.rw): 0 apelul sus, 1 poza jos-stânga, 2 microfonul jos-dreapta.
  function app(m, o, extra) { return { d: ["app", 330, 300, m, o], x: 105, y: 246, fx: "viz", dt: 0, ...extra }; }
  const BUT = { apel: [406, 273], poza: [133, 516], mic: [407, 516], camp: [270, 516] };
  // degetul: vârful pe buton; urcă la 0,15 s și iese la 1,35 s
  function deget(b) { const [cx, cy] = BUT[b]; return { d: ["deget", 56], x: cx - 27, y: cy + 2, fx: "up", dt: 0.15, fara: 1, iese: -1.25 }; }
  // butonul apăsat se aprinde la 0,85 s și se stinge la 1,8 s
  const apasa = (k, c) => [[k, -0.75, c, -1.7]];
  const intro = (a) => ({ at: 0, s: "L", a: { t0: 0.05, con: 0, ...a } });

  for (const lang of ["ro", "en"]) {
    DM.forEach((f, k) => {
      const nr = String(k + 1).padStart(2, "0"), id = `dm${nr}-${lang}`;
      const S = (ro, en) => (lang === "ro" ? ro : en);
      const d = f(S, lang);
      const [at, ap, bar, url] = d.pret;
      const fin = lang === "ro" ? { ap, bar, url, lansare: d.lansare || LANSARE, ...(d.pretRo ? { pret: d.pretRo } : {}) } : { ap, bar, url, pret: d.pretEn || "$5.99 A MONTH", sus: true };
      out[id] = {
        voce: `demo/${id}.mp3`, cuvinte: `demo/${id}-cuvinte.json`, tema: TEMA[k], marcaj: TEMA[k] === "alb",
        off: d.off ?? 1.5, fara: at,
        ...(lang === "en" ? { tr: { "Apasă mai jos ↓": "Tap below ↓" } } : {}),
        out: lang === "ro" ? `demo/ro/fulger-demo-${nr}-${NUME[k]}.mp4` : `demo/en/fulger-demo-${nr}-${NUME_EN[k]}.mp4`,
        sc: [...d.sc, { at, s: "final", a: fin }],
      };
    });
  }
  return out;

  // DM-01 · Poza unei hârtii / Photo of a letter · Albastru Electric
  function dm01(S) {
    return {
      pret: S([26, 29, 30, 34], [32, 32, 33, 37]),
      sc: [intro({
        tit: S([[[["O", 0], [` ${l("poză.")}`, 2]], 0], [[["Ce e.", 10], [" Ce faci.", 12], [`<br>${l("Până când.")}`, 17]], 5], [[[l("Memento?"), 25]], 19]],
          [[[["One", 0], [` ${l("photo.")}`, 2]], 0], [[["What.", 12], [" What to do.", 15], [`<br>${l("By when.")}`, 21]], 6], [[[l("Reminder?"), 31]], 23]]),
        el: [app([{ foto: 1 }, { fl: S(["CE E", "CE FACI", "PÂNĂ CÂND"], ["WHAT IT IS", "WHAT TO DO", "BY WHEN"]) }, { ft: S("Să-ți pun un memento?", "Want me to set a reminder?") }, { btn: S("Pune memento", "Set reminder") }], { ph: S("Mesaj", "Message") },
          { hi: apasa(1), seq: S([[0, 2], [1, 9], [2, 21], [3, 24]], [[0, 2], [1, 10], [2, 25], [3, 31]]) }), deget("poza")],
      })],
    };
  }

  // DM-02 · Mesajul vocal / Voice message · Roz Electrizant
  function dm02(S) {
    return {
      pret: S([23, 26, 27, 31], [24, 24, 25, 29]),
      sc: [intro({
        tit: S([[[["Apeși.", 3], [` ${l("Vorbești.")}`, 7]], 0], [[["Te", 9], [` ${l("înțelege.")}`, 10]], 8], [[["Îl poți și", 16], [` ${l("asculta.")}`, 19]], 14]],
          [[[["Tap.", 2], [` ${l("Talk.")}`, 7]], 0], [[["It", 8], [` ${l("understands.")}`, 9]], 8], [[["Listen", 16], [` ${l("back.")}`, 19]], 13]]),
        el: [app([{ voc: "0:04" }, { f: 3 }, { asc: S("Ascultă", "Listen") }], { ph: S("Mesaj", "Message") },
          { hi: apasa(2), seq: S([[0, 7], [1, 10], [2, 17]], [[0, 7], [1, 9], [2, 16]]) }), deget("mic"),
          // unda vocii: cât vorbești (lângă microfon) și când asculți răspunsul (lângă buton)
          { d: ["unde", 52], x: 444, y: 488, fx: "viz", i: S(6, 5), iese: S(8, 8), fara: 1 },
          { d: ["unde", 44], x: 250, y: 440, fx: "sc", i: S(19, 19) }],
      })],
    };
  }

  // DM-03 · Memento-ul / Reminder · Mov Cyber
  function dm03(S) {
    return {
      pret: S([21, 24, 25, 29], [24, 24, 25, 29]),
      sc: [
        intro({
          tit: S([[[["Spui", 1], [` ${l("o dată.")}`, 3]], 0]], [[[["Say it", 0], [` ${l("once.")}`, 2]], 0]]),
          el: [app([{ u: S("Amintește-mi joi la 8 să sun la service.", "Remind me Thursday at 8 to call the mechanic.") }, { ft: S("Gata. Joi, la 8:00.", "Done. Thursday, 8:00 AM.") }], { ph: S("Mesaj", "Message"), cu: 1 },
            { cu: [0, 6], seq: S([[0, 4], [1, 11]], [[0, 3], [1, 11]]) }), deget("camp")],
        }),
        { at: 12, s: "L", h: S([["Joi, la 8:", 12], [` ${l("îți scrie.")}`, 16]], [["Thursday at 8:", 12], [`<br>${l("it messages you.")}`, 16]]),
          a: { el: [{ d: ["ceas", 170, 0, 0], x: 64, y: 290, fx: "sc", roti: [12, 0, 240, 0, 1440] },
            { d: ["tag", S("JOI · 08:00", "THU · 8:00 AM"), "#EDEDE6", "#161614", 18], x: 290, y: 312, i: 14 },
            { d: ["notif", true], x: 290, y: 380, i: 16 }] } },
        { at: S(17, 18), s: "L", h: S([["Cu", 17], [` ${l("notificare.")}`, 18]], [["With a", 18], [` ${l("notification.")}`, 20]]),
          a: { con: 0, el: [{ d: ["blocat", 250, S("08:00", "8:00"), S("Joi", "Thursday"), "Fulger", S("Sună la service.", "Call the mechanic.")], x: 145, y: 246, fx: "viz", seqDoar: true, seq: [[0, S(18, 20)]] }] } },
      ],
    };
  }

  // DM-04 · Mailul (doar citește) / Email (read-only) · Portocaliu Foc
  function dm04(S) {
    return {
      pret: S([24, 27, 28, 32], [25, 25, 26, 30]),
      sc: [
        intro({
          tit: S([[[["Legi mailul", 1], [` ${l("o dată.")}`, 3]], 0]], [[[["Connect", 0], [` ${l("once.")}`, 3]], 0]]),
          el: [{ d: ["setari", 330, S("Meniu › Conexiuni", "Menu › Connections"), S("Conexiuni", "Connections"), [["mail", S("Mail", "Email"), S("Mailuri, program, întâlniri", "Emails, schedule, meetings"), "flip"]]], x: 105, y: 262, fx: "viz", dt: 0, flip: -0.75 },
            { d: ["deget", 56], x: 364, y: 372, fx: "up", dt: 0.15, fara: 1, iese: -1.25 },
            { d: ["txt", S("Gata, mailul e conectat.", "Done, your email is connected."), 19, "#EDEDE6", 480], x: 30, y: 440, fx: "up", i: 3 }],
        }),
        { at: 6, s: "L", h: S([["Am ceva", 8], [` ${l("important?")}`, 10]], [["Anything", 8], [` ${l("important?")}`, 9]]),
          a: { con: 0, el: [app([{ u: S("Am ceva important?", "Anything important?") }, { f: 2 }], { ph: S("Mesaj", "Message") }, { seq: S([[0, 10], [1, 15]], [[0, 9], [1, 14]]) })] } },
        { at: 16, s: "L", h: S([[l("Doar citește."), 17]], [["It", 16], [` ${l("just reads.")}`, 18]]),
          a: { el: [{ d: ["ico2", "trimite", 110], x: 125, y: 300, taie: S(19, 21) }, { d: ["ico2", "sterge", 110], x: 305, y: 300, taie: S(22, 23) },
            { d: ["txt", S("TRIMITE", "SEND"), 16, "#cfcfc8", 130], x: 115, y: 428, fx: "viz", fara: 1 }, { d: ["txt", S("ȘTERGE", "DELETE"), 16, "#cfcfc8", 130], x: 295, y: 428, fx: "viz", fara: 1 }] } },
      ],
    };
  }

  // DM-05 · Scrie ca tine / Writes like you · Alb Pur (cu marcaj)
  function dm05(S) {
    return {
      pret: S([22, 25, 26, 30], [22, 22, 23, 27]),
      sc: [
        intro({
          tit: S([[[["Spui", 0], [` ${l("ce vrei.")}`, 2]], 0], [[[l("Gata scris."), 8]], 5]], [[[["Say", 0], [` ${l("what you mean.")}`, 3]], 0], [[[l("Ready to send."), 10]], 4]]),
          el: [app([{ u: S("zi-i proprietarului că plătesc luni", "tell my landlord I'll pay monday") },
            { ft: S("Bună ziua! Vă anunț că plata chiriei ajunge luni. Mulțumesc pentru răbdare.", "Hi! Just a heads-up: the rent will reach you on Monday. Thanks for your patience.") }],
          { ph: S("Mesaj", "Message"), cu: 1 }, { cu: [0, 6], seq: S([[0, 4], [1, 7]], [[0, 3], [1, 8]]) }), deget("camp")],
        }),
        { at: S(9, 11), s: "L", h: S([["Sună a", 17], [` ${l("tine.")}`, 21]], [["Sounds like", 19], [` ${l("you.")}`, 21]]),
          a: { el: [{ d: ["setari", 330, S("Meniu › Personalizează", "Menu › Your style"), S("Personalizează", "Your style"), [[null, S("Învață cum vorbești", "Learns how you talk"), S("Preia tonul și cuvintele tale.", "Picks up your tone and your words."), "flip"]]], x: 105, y: 290, fx: "viz", flip: S(12, 15) }] } },
      ],
    };
  }

  // DM-06 · Apelul și Chogni / Calls and Chogni · Albastru Electric
  function dm06(S) {
    return {
      pret: S([24, 27, 28, 32], [28, 28, 29, 33]),
      sc: [
        intro({ el: [app([{ f: 2 }], { ph: S("Mesaj", "Message") }, { hi: apasa(0) }), deget("apel")] }),
        { at: S(5, 6), s: "L", h: S([["Vorbești,", 6], [` ${l("ca la telefon.")}`, 11]], [["Talk,", 7], [` ${l("like a call.")}`, 13]]),
          a: { con: 0, el: [{ d: ["apel", 250, "Fulger", "00:07"], x: 145, y: 246, fx: "viz", pulsa: [S(6, 7), 9, "y"] }] } },
        { at: S(12, 14), s: "L", h: S([["Când merită,", 17], [` ${l("te sună.")}`, 18]], [["When it matters,", 19], [` ${l("it calls.")}`, 20]]),
          a: { con: 0, el: [{ d: ["teSuna", 250, S("FULGER TE SUNĂ", "FULGER CALLS YOU"), "Fulger", S("Respinge", "Decline"), S("Răspunde", "Answer")], x: 145, y: 246, fx: "viz", pulsa: [S(18, 20), 7, "s"] },
            { d: ["txt", S("Cu Chogni pornit: cel mult o dată pe zi, între 9 și 21.", "With Chogni on: at most once a day, 9 AM to 9 PM."), 15, "#cfcfc8", 500], x: 20, y: 204, fx: "viz", i: S(21, 23), fara: 1 }] } },
      ],
    };
  }

  // DM-07 · Fulger sau Fulger Pro / Fulger or Fulger Pro · Verde Neon (fără deget la început: vocea intră imediat)
  function dm07(S) {
    const tg = (s, x, i) => ({ d: ["txt", s, 15, "#C6FF4A", 160], x, y: 512, fx: "up", i, fara: 1 });
    return {
      off: 0.4,
      pret: S([45, 46, 46, 57], [39, 39, 40, 49]),
      pretRo: "FULGER 25 LEI · FULGER PRO 75 LEI / LUNĂ", lansare: "prețuri de lansare, până pe 31 ianuarie 2027",
      pretEn: "FULGER $5.99 · FULGER PRO $15.99 / A MONTH",
      sc: [
        { at: 0, s: "L", a: { con: 0,
          tit: S([[[["Fulger sau", 1], [` ${l("Fulger Pro?")}`, 3]], 0], [[["Fulger:", 4], [` ${l("zi cu zi.")}`, 9]], 4], [[["Pro: se gândește", 13], [`<br>${l("mai mult.")}`, 15]], 10]],
            [[[["Fulger or", 1], [` ${l("Fulger Pro?")}`, 3]], 0], [[["Fulger:", 4], [` ${l("every day.")}`, 8]], 4], [[["Pro: thinks", 11], [` ${l("longer.")}`, 12]], 9]]),
          el: [{ d: ["plan", 200, "FULGER", S("Pentru zi cu zi.", "For every day.")], x: 50, y: 262, i: 0, aprinde: 4 },
            { d: ["plan", 200, "FULGER PRO", S("Se gândește mai mult înainte să răspundă.", "Thinks longer before it answers."), 1], x: 290, y: 262, i: 2, aprinde: S(10, 9) },
            tg(S("DECIZII", "DECISIONS"), 30, S(20, 17)), tg(S("BANI", "MONEY"), 190, S(21, 18)), tg(S("MUNCĂ", "WORK"), 350, S(23, 20))] } },
        { at: S(24, 21), s: "L", h: S([["Mai mult", 26], [` ${l("loc.")}`, 28]], [["More", 24], [` ${l("room.")}`, 25]]),
          a: { el: [{ d: ["comp", 440, ["FULGER", "PRO"], [[S("POZE PE ZI", "PHOTOS A DAY"), 5, 30], [S("CONVERSAȚII", "CONVERSATIONS"), 2, 5]]], x: 50, y: 290, fx: "viz",
            hi: S([[0, 29, "#2E2E2B"], [1, 39, "#2E2E2B"]], [[0, 26, "#2E2E2B"], [1, 34, "#2E2E2B"]]) }] } },
      ],
    };
  }
};

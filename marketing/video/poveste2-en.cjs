// Versiunile în engleză (pentru SUA) ale celor 7 povești. Fiecare clip refolosește scenele clipului românesc („din”),
// cu altă voce (poveste/en/*.mp3), titluri în engleză și etichetele din desene traduse (tr).
// Textul englez are exact aceleași propoziții, în aceeași ordine, ca vocea românească: motorul pune cap la cap
// începutul fiecărei propoziții (ancore) și mută pe vocea engleză tot ce era legat de cuvintele românești.
// În titluri, indicele poate fi un cuvânt („that's”): se caută în vocea engleză de la începutul propoziției scenei,
// după cuvântul titlului de dinainte. „anc” adaugă ancore în mijlocul propoziției: [indice român, cuvânt englez].
module.exports = (CLIPURI, r, l) => {
  const LANSARE = "launch price until February 1, 2027";
  // Etichete comune tuturor clipurilor (textul exact din desen → engleză).
  const TR = {
    "Apasă mai jos ↓": "Tap below ↓",
    "25 LEI / LUNĂ": "25 LEI A MONTH (ABOUT $6)",
    "Fulger te sună": "Fulger is calling",
    "TU": "YOU",
    "FACTURĂ": "BILL",
    "PE TONUL TĂU": "YOUR TONE",
    "UN SALARIU": "A PAYCHECK",
    "ȚINE MINTE": "REMEMBERS",
    "AZI": "TODAY",
    "MÂINE": "TOMORROW",
  };
  const pornit = (i) => ({ a: { i }, h: [["That's where", "that's"], [` ${l("Fulger")} started.`, "fulger"]] });
  const versiuni = [[l("Version after version."), "version"]];
  const parte = [["Part of the", "part"], [` ${l("story.")}`, "story"]];
  const creste = (x) => [...x, [`<br>${l("It keeps growing.")}`, "keeps"]];
  const final = { lansare: LANSARE };

  const EN = {
    drum: {
      voce: "d", out: "drum",
      tr: {
        "9,99 lei": "$4.99", "29,99 lei": "$7.99", "59,99 lei": "$12.99", "89,99 lei": "$16.99", "109,99 lei": "$19.99",
        "109,99 lei / lună": "$19.99 / month", "ECHIPA FULGER · ROMÂNIA": "MADE IN ROMANIA",
        "Vorbește firesc": "Talks naturally", "Ține minte": "Remembers", "Te ajută singur": "Helps unasked",
        "CITEȘTE": "READS", "ALEGE": "PICKS", "AMINTEȘTE": "REMINDS",
        "leu": "20¢", "25 lei ÷ 30 de zile": "25 lei ÷ 30 days",
        "mai scump": "pricier", "BUN": "GOOD", "PREȚ CORECT": "FAIR PRICE",
        "Mail": "Email", "Te sună": "Calls you", "Memorie": "Memory", "Facturi": "Bills", "Mementouri": "Reminders", "Vocale": "Voice notes", "Poze": "Photos",
        "Cine ți-a amintit de factură?": "Who reminded you about the bill?",
      },
      anc: [[88, "bills"], [89, "letters"], [94, "fine"], [103, "talk"], [108, "remember"], [117, "help"]],
      a: { romana: { h: [["BILLS", 88, 40, 250], ["LETTERS", 89, 410, 260], ["FINE PRINT", 94, 60, 400]] }, final },
      h: {
        cumpar: [["What makes an AI assistant", "what"], [`<br>so ${r("expensive?")}`, "so"]],
        reteta: [["Model", "model"], [" + servers", "servers"], [` ${r("+ time")}`, "time"]],
        scena: [["Offices.", "offices"], [" Ads.", "ads"], [` ${r("Marketing.")}`, "marketing"]],
        raft: [["Good.", "good"], [` ${r("But pricey.")}`, "it's"]],
        gol: [["No fancy offices.", "no"], [" No big ads.", "no"]],
        esenta: [[l("Just what helps you."), "just"]],
        romana: [["Made in Romania.", "built"], [`<br>${l("Plain English.")}`, "plain"]],
        versiuni,
        legat: [["Email.", "email"], [" Calendar.", "calendar"], [` ${l("Phone.")}`, "phone"]],
        leu: [[`${l("About 20¢")} a day`, "twenty"]],
        cantar: [["Good.", "good"], [` ${l("Fair price.")}`, "fair"]],
        creste: [["Fulger 1.3", "version"], [`<br>${l("It keeps growing.")}`, "keeps"]],
      },
    },
    hartia: {
      voce: "h", out: "paperwork",
      tr: {
        "DECIZIE": "NOTICE", "TERMEN": "DEADLINE", "ARTICOLE": "SECTIONS", "în temeiul": "pursuant to", "contribuabil": "taxpayer", "debit": "balance due",
        "UN VĂR": "A COUSIN", "CONTABILUL": "ACCOUNTANT", "INTERNET": "ONLINE", "DEPĂȘIT": "MISSED",
        "PE ROMÂNEȘTE": "IN PLAIN ENGLISH", "CONTABIL": "ACCOUNTANT", "Aici ai nevoie de contabil.": "This one is for your accountant.",
      },
      anc: [[116, "irs"], [117, "medical"], [118, "leases"], [119, "letters"], [128, "explain"], [134, "tell"], [139, "remind"],
        [160, "businesses"], [162, "chose"], [166, "anyone"], [176, "paperwork"], [178, "email"], [181, "calendar"]],
      a: {
        romana: { h: [["IRS", 116, 40, 250], ["MEDICAL", 117, 410, 252], ["LEASE", 118, 52, 400], ["CITY", 119, 404, 404]] },
        masa: { l: [["Explains simply", 128], ["What to do", 134], ["Deadline reminder", 139]] },
        alege: { st: "JUST BUSINESSES", dr: "ANYONE" },
        hub: { it: [["HARTIE", "Paperwork", 176], ["mail", "Email", 178], ["cal", "Calendar", 181]] },
        final,
      },
      h: {
        h_scrisoare: [["One letter.", "letter"], [`<br>${r("One ruined day.")}`, "day"]],
        h_plic: [["Deadlines.", "deadlines"], [" Legal terms.", "legal"], [`<br>${r("Words nobody uses.")}`, "words"]],
        h_intrebari: [["Wrong?", "wrong"], [` ${r("Do I pay?")}`, "pay"], ["<br>By when?", "by"]],
        h_ajutor: [["Cousin.", "cousin"], [" Accountant.", "accountant"], [" Online.", "online"]],
        h_seara: [["Helpful.", "help"], [`<br>${r("Not at 10 p.m.")}`, "ten"]],
        h_maine: [["Tomorrow.", "tomorrow"], [`<br>${r("Too late.")}`, "passes"]],
        pornit: pornit(87).h,
        h_dorit: [["One photo.", "photo"], [` ${l("Plain English.")}`, "plain"]],
        romana: [[l("The language of paperwork:"), "language"], ["<br>IRS.", "irs"], [" Medical bills.", "medical"], [" Leases.", "leases"]],
        versiuni,
        masa: [["Simple.", "simply"], [" What to do.", "do"], [` ${l("The deadline.")}`, "deadline"]],
        h_contabil: [["Not your accountant.", "doesn't"], [`<br>${l("Tells you when.")}`, "tells"]],
        alege: [["We chose:", "chose"], ["<br>for ", "for"], [l("anyone."), "anyone"]],
        hub: creste([["Paperwork.", "paperwork"], [" Email.", "email"], [" Calendar.", "calendar"]]),
        parte,
      },
    },
    uitatul: {
      voce: "u", out: "forgetting",
      tr: {
        "PENALIZARE": "LATE FEE", "PRIETEN SUPĂRAT": "UPSET FRIEND", "CLIENT PIERDUT": "LOST CLIENT",
        "RĂSPUNDE": "ANSWERS", "SCRIE PRIMUL": "MESSAGES FIRST",
      },
      anc: [[160, "remembers"], [163, "messages"], [166, "calls"]],
      a: { hub: { it: [["chip", "Remembers", 160], ["mail", "Messages first", 163], ["telefon", "Calls you", 166]] }, final },
      h: {
        u_uitat: [["What did you ", "how"], [r("forget"), "forget"], ["<br>this week?", "this"]],
        u_cap: [["Not that you don't care.", "not"], [`<br>${r("Too much at once.")}`, "too"]],
        u_liste: [["Lists.", "lists"], [" Notes.", "notes"], [" Alarms.", "alarms"], [`<br>${r("Dozens of alarms.")}`, "dozens"]],
        u_bune: [["Good.", "good"], [`<br>${r("But you have to open them.")}`, "open"]],
        u_obosit: [["Tired.", "tired"], [` ${r("You forget.")}`, "forget"]],
        u_tarziu: [["You find out ", "find"], [r("too late."), "too"]],
        pornit: pornit(90).h,
        u_intrebat: [["What if ", "what"], [l("it"), "assistant"], [" remembered?", "remembering"]],
        u_pasi: [["Answers.", "answered"], [" Remembers.", "remember"], [`<br>${l("Messages first.")}`, "message"]],
        u_suna: [["When it matters,", "matters"], [` ${l("it calls.")}`, "calls"]],
        u_ales: [[r("All day?"), "all"], [`<br>${l("Only when")}`, "only"], [` ${l("it's worth it.")}`, "worth"]],
        u_lasa: [["You've got enough.", "enough"], [`<br>${l("Let it remember.")}`, "let"]],
        hub: [["Remembers.", "remembers"], [" Messages first.", "messages"], ["<br>Calls you.", "calls"], [` ${l("It keeps growing.")}`, "keeps"]],
        parte,
      },
    },
    seara: {
      voce: "s", out: "evenings",
      tr: {
        "ÎNCHIS": "CLOSED", "OFERTĂ": "QUOTE", "FACTURĂ": "INVOICE", "Bună seara!": "Hi there!", "Mai aveți pe stoc?": "Still in stock?",
        "ȘEF": "BOSS", "SECRETARĂ": "ASSISTANT", "CONTABIL": "BOOKKEEPER", "IMPORTANT": "IMPORTANT", "SCADENȚĂ": "DUE",
      },
      anc: [[143, "companies"], [146, "chose"], [152, "do"], [156, "writes"], [157, "reads"], [159, "reminds"], [162, "calls"]],
      a: {
        alege: { st: "BIG COMPANIES", dr: "DOING IT ALL" },
        hub: { it: [["creion", "Writes", 156], ["mail", "Reads", 157], ["cal", "Reminds", 159], ["telefon", "Calls you", 162]] },
        final: { ...final, linie: ["And take your evenings back.", 192] },
      },
      h: {
        s_ora: [["What time does", "what"], [`<br>${r("your workday end?")}`, "workday"]],
        s_mesaje: [["Emails.", "emails"], [" Quotes.", "quotes"], [" Invoices.", "invoices"], [`<br>${r("Messages.")}`, "customers"]],
        s_firma: [["Boss.", "boss"], [" Assistant.", "assistant"], [" Bookkeeper.", "bookkeeper"]],
        s_seara: [["At night.", "night"], [" Tired.", "tired"], [`<br>${r("On your phone.")}`, "phone"]],
        s_angaja: [["A good hire", "good"], [" helps.", "take"], [`<br>${r("But costs a paycheck.")}`, "paycheck"]],
        s_ora2: [["Another hour.", "another"], [`<br>${r("And another.")}`, "and"]],
        pornit: pornit(87).h,
        s_dorit: [["Some help.", "help"], [`<br>${l("Without a salary.")}`, "without"]],
        s_scrie: [["Writes", "write"], [` ${l("like you.")}`, "like"]],
        s_citeste: [["Reads your email.", "read"], [`<br>${l("In brief.")}`, "briefly"]],
        s_agenda: [["Meetings.", "meetings"], [` ${l("Due dates.")}`, "due"]],
        alege: [["We chose:", "chose"], ["<br>people who ", "people"], [l("do it all"), "do"], [` ${l("themselves.")}`, "themselves"]],
        hub: [["Writes.", "writes"], [" Reads.", "reads"], [" Reminds.", "reminds"], ["<br>Calls you.", "calls"], [` ${l("It keeps growing.")}`, "keeps"]],
        parte,
      },
    },
    mesajul: {
      voce: "m", out: "message",
      tr: {
        "PROPRIETAR": "LANDLORD", "BANCĂ": "BANK", "CLIENT": "CLIENT", "NEPLĂTIT": "UNPAID", "PREA DUR": "TOO HARSH", "PREA MOALE": "TOO SOFT",
        "Cum sună?": "How's this?", "CA EL": "LIKE THEM", "NU CA TINE": "NOT LIKE YOU",
        "PE DRUM": "ON THE WAY", "LA MASĂ": "AT DINNER", "CIORNE": "DRAFTS", "POIMÂINE": "NEXT DAY",
        "CLAR": "CLEAR", "PERSONALIZEAZĂ": "YOUR STYLE", "Învață cum vorbești": "Learns how you talk",
        "Salut!": "Hey!", "Mersi mult": "Thanks a lot", "Ne auzim": "Talk soon",
      },
      anc: [[143, "sound"], [150, "polite"], [154, "short"], [163, "book"], [165, "chose"], [169, "you"], [172, "writes"], [175, "reads"], [178, "remembers"]],
      a: {
        masa: { l: [["Sounds like you", 143], ["Polite, not weak", 150], ["Short", 154]] },
        alege: { st: "BY THE BOOK", dr: "LIKE YOU" },
        hub: { it: [["creion", "Writes", 172], ["mail", "Email", 175], ["chip", "Remembers", 178]] },
        final,
      },
      h: {
        m_scrie: [["How often do you ", "how"], [r("rewrite"), "rewrite"], ["<br>one message?", "the"]],
        m_cui: [["Landlord.", "landlord"], [" Bank.", "bank"], [`<br>${r("A client.")}`, "client"]],
        m_rescrie: [["Too harsh.", "harsh"], [" Deleted.", "delete"], [`<br>${r("Too soft.")}`, "apologizing"]],
        m_variante: [[r("Ten versions."), "ten"], ["<br>Three lines.", "three"]],
        m_prieten: [["A good friend.", "good"], [`<br>${r("But writes like them.")}`, "they'd"]],
        m_ciorne: [["Unsent.", "unsent"], [` ${r("In drafts.")}`, "drafts"], ["<br>Until tomorrow.", "until"]],
        pornit: pornit(97).h,
        m_dorit: [["Say what you mean.", "say"], [`<br>${l("Ready to send.")}`, "ready"]],
        m_invata: [["Writes clearly.", "write"], [`<br>${l("In your own words.")}`, "own"]],
        versiuni,
        masa: [["Like you.", "sound"], [" Polite.", "polite"], [` ${l("Short.")}`, "short"]],
        alege: [["We chose:", "chose"], ["<br>to write ", "write"], [l("like you."), "like"]],
        hub: creste([["Writes.", "writes"], [" Email.", "email"], [" Remembers.", "remembers"]]),
        parte,
      },
    },
    mainile: {
      voce: "n", out: "hands",
      tr: {
        "GĂTEȘTI": "COOKING", "SACOȘE": "GROCERIES", "COPILUL": "THE BABY", "VASE": "DISHES",
        "SUNĂ LA SERVICE": "CALL THE MECHANIC", "PLĂTEȘTE": "PAY", "RĂSPUNDE": "REPLY", "ECRAN MIC": "TINY SCREEN",
        "MAI ÎNCOLO": "LATER", "DE FĂCUT": "TO DO", "VOCE CALDĂ": "WARM VOICE",
      },
      anc: [[157, "type"], [159, "chose"], [164, "too"], [171, "listens"], [172, "talks"], [173, "remembers"], [177, "calls"]],
      a: {
        alege: { st: "JUST TYPES", dr: "TALKS, TOO" },
        hub: { it: [["mic", "Listens", 171], ["voce", "Talks", 172], ["chip", "Remembers", 173], ["telefon", "Calls you", 177]] },
        final,
      },
      h: {
        n_maini: [["How much of your day", "how"], ["<br>with your hands ", "with"], [r("full?"), "full"]],
        n_ocupat: [["Cooking.", "cooking"], [" Groceries.", "groceries"], ["<br>The baby.", "baby"], [` ${r("Dishes.")}`, "dishes"]],
        n_gand: [["A thought:", "thought"], ["<br>Mechanic.", "mechanic"], [" Pay.", "pay"], [` ${r("Reply.")}`, "back"]],
        n_tasta: [["Everything gets ", "everything"], [r("typed."), "typed"], ["<br>With one finger.", "with"]],
        n_incolo: [["Later.", "later"], [`<br>${r("The thought is gone.")}`, "gone"]],
        n_notite: [["Voice memos.", "voice"], [" They help.", "help"], [`<br>${r("You listen yourself.")}`, "listen"]],
        n_lista: [[r("The list in your head"), "list"], ["<br>keeps growing.", "keeps"]],
        pornit: pornit(99).h,
        n_dorit: [["Just ", "simply"], [l("talk."), "talk"]],
        n_asculta: [["Listens.", "listen"], [`<br>${l("Understands you.")}`, "understands"]],
        n_voce: [["Talks back,", "answer"], [` ${l("warmly.")}`, "warm"]],
        n_suna: [["Calls you,", "call"], [` ${l("when it matters.")}`, "matters"], ["<br>Remembers.", "remember"]],
        versiuni,
        alege: [["We chose:", "chose"], ["<br>to make it ", "make"], [l("talk."), "talk"]],
        n_tu: [["You talk.", "you"], [`<br>${l("It remembers.")}`, "it"]],
        hub: [["Listens.", "listens"], [" Talks.", "talks"], [" Remembers.", "remembers"], ["<br>Calls you.", "calls"], [` ${l("It keeps growing.")}`, "keeps"]],
        parte,
      },
    },
    dimineata: {
      voce: "i", out: "morning",
      tr: {
        "Ați văzut?": "Did you see?", "Mâine?": "Tomorrow?", "Cine vine?": "Who's coming?",
        "ÎNTÂLNIRE": "MEETING", "MUTATĂ": "MOVED", "SCADENTĂ": "DUE", "MEMENTO": "REMINDER", "UITAT": "FORGOTTEN",
        "Ce am azi?": "What do I have today?", "SCURT": "SHORT", "Amintește-mi la 9.": "Remind me at 9.", "PRIMUL": "FIRST",
      },
      anc: [[156, "everything"], [158, "chose"], [163, "matters"], [170, "email"], [173, "calendar"], [177, "messages"]],
      a: {
        alege: { st: "EVERYTHING", dr: "WHAT MATTERS" },
        hub: { it: [["mail", "Email", 170], ["cal", "Calendar", 173], ["clopotel", "Messages first", 177]] },
        final,
      },
      h: {
        i_trezit: [["First thing", "first"], [`<br>${r("in the morning?")}`, "morning"]],
        i_notif: [["Emails.", "emails"], [" Notifications.", "notifications"], ["<br>Calendar.", "calendar"], [` ${r("Group chat.")}`, "group"]],
        i_cauta: [["What matters today?", "what"], [`<br>${r("Among a hundred.")}`, "among"]],
        i_scapa: [[r("Something slips by."), "something"]],
        i_aplicatii: [["Good apps.", "good"], [" Each its own piece.", "each"], [`<br>${r("You put it together.")}`, "together"]],
        i_fuga: [["7 a.m.", "seven"], [" In a rush.", "rush"], [`<br>${r("Coffee goes cold.")}`, "coffee"]],
        pornit: pornit(99).h,
        i_dorit: [["Just one thing:", "one"], [`<br>${l("What do I have today?")}`, "what"]],
        i_legat: [["Email.", "email"], [` ${l("Calendar.")}`, "calendar"]],
        i_memento: [["Reminds you", "remind"], [`<br>${l("right on time.")}`, "time"]],
        i_primul: [["Something to say?", "something"], [`<br>${l("It messages first.")}`, "message"]],
        versiuni,
        alege: [["We chose:", "chose"], ["<br>only ", "only"], [l("what matters."), "what"]],
        i_restul: [["The rest can ", "the"], [l("wait."), "wait"]],
        hub: creste([["Email.", "email"], [" Calendar.", "calendar"], [" Messages first.", "messages"]]),
        parte,
      },
    },
  };

  // Povești noi, doar în engleză (nu au clip românesc): scenele sunt scrise direct pe indicii cuvintelor din vocea engleză
  // (poveste/en/<voce>-cuvinte.json), ca la clipurile românești. Prețul de pe final e fix, în dolari („pret”), fără rândul de lansare.
  const PRET = "$5.99 A MONTH";
  const NOU = {
    // „Inbox” (Albastru Electric): paza pe mail, Gmail și mailul de serviciu, la 15 minute. Fulger se aude la cuvântul 102.
    "inbox-en": {
      voce: "poveste/en/e.mp3", cuvinte: "poveste/en/e-cuvinte.json", out: "en/fulger-story-inbox.mp4", tema: "albastru",
      sc: [
        { at: 0, s: "ib_count", h: [["How many emails", 0], [`<br>${r("today?")}`, 6]] },
        { at: 7, s: "ib_pile", h: [["Newsletters.", 7], [" Sales.", 8], ["<br>Receipts.", 9], [` ${r("Updates.")}`, 10]] },
        { at: 18, s: "ib_one", h: [["Somewhere in the pile,", 19], [`<br>${r("one email matters.")}`, 23]] },
        { at: 27, s: "ib_cine", h: [["Landlord.", 28], [" Client.", 34], [`<br>${r("A payment.")}`, 40]] },
        { at: 45, s: "ib_tarziu", h: [["Three days later.", 49], [`<br>${r("Under forty promos.")}`, 52]] },
        { at: 55, s: "ib_iar", h: [["Again.", 60], [" And again.", 61], [`<br>${r("Just in case.")}`, 69]] },
        { at: 72, s: "ib_filtre", h: [["Filters. Folders.", 72], [" They help.", 77], [`<br>${r("Email keeps changing.")}`, 88]] },
        { at: 91, s: "ib_uita", h: [[r("You still have to look."), 93], ["<br>Every single time.", 97]] },
        { at: 100, s: "pornit", a: { i: 102 }, h: [["That's where", 100], [` ${l("Fulger")} started.`, 102]] },
        { at: 104, s: "ib_dorit", h: [["Your inbox", 106], [` ${l("tells you.")}`, 109], ["<br>Stop checking.", 117]] },
        { at: 122, s: "ib_citeste", h: [["Reads your email.", 128], [`<br>${l("What's important.")}`, 134]] },
        { at: 136, s: "ib_conect", h: [["Gmail.", 140], [` ${l("Work email.")}`, 143]] },
        { at: 145, s: "ib_paza", h: [["Every 15 minutes.", 153], [`<br>${l("Important? It tells you.")}`, 162]] },
        { at: 168, s: "versiuni", a: { v: [["v0.3", 168], ["v0.8", 169], ["v1.3", 170]] }, h: [[l("Version after version."), 168]] },
        { at: 171, s: "masa", a: { l: [["Who it's from", 177], ["What it's about", 180], ["What to do", 186]] }, h: [["Who.", 175], [" What.", 178], [` ${l("What to do.")}`, 182]] },
        { at: 187, s: "alege", a: { st: "EVERY EMAIL", iSt: 193, iAles: 196, dr: "WHAT MATTERS", iDr: 201, stH: "TOT", drH: "UNUL" }, h: [["We chose:", 196], ["<br>what ", 200], [l("matters."), 201]] },
        { at: 202, s: "x_restul", a: { t1: 203, ok: 205 }, h: [["The promos can ", 202], [l("wait."), 205]] },
        { at: 206, s: "hub", a: { it: [["mail", "Reads", 208], ["ochi", "Keeps watch", 211], ["clopotel", "Messages first", 214]], cr: 219 }, h: [["Reads.", 208], [" Watches.", 211], [" Messages.", 214], [`<br>${l("It keeps growing.")}`, 219]] },
        { at: 221, s: "parte", a: { tu: 226, pov: 229 }, h: [["Part of the", 226], [` ${l("story.")}`, 229]] },
        { at: 232, s: "final", a: { ap: 233, bar: 235, url: 237, pret: PRET } },
      ],
    },
    // „Photos” (Roz Electrizant): îi trimiți o poză și îți spune ce e, pe înțeles. Fulger se aude la cuvântul 108.
    "photos-en": {
      voce: "poveste/en/p.mp3", cuvinte: "poveste/en/p-cuvinte.json", out: "en/fulger-story-photos.mp4", tema: "roz", rosu: "#FF7A3D",
      sc: [
        { at: 0, s: "ph_ce", h: [["You look at something.", 4], [`<br>${r("No idea what it means.")}`, 9]] },
        { at: 14, s: "ph_semn", h: [["A parking sign.", 15], [`<br>${r("Four rules.")}`, 18]] },
        { at: 23, s: "ph_eticheta", h: [["A sweater tag.", 24], [`<br>${r("Tiny symbols.")}`, 31]] },
        { at: 33, s: "ph_cod", h: [["A blinking code.", 34], ["<br>A menu.", 40], [` ${r("Can't say it.")}`, 44]] },
        { at: 48, s: "ph_ghicesti", h: [[r("So you guess."), 50], ["<br>And hope.", 54]] },
        { at: 72, s: "ph_cauta", h: [["Searching helps.", 76], [`<br>${r("But what do you type?")}`, 85]] },
        { at: 95, s: "ph_pagini", h: [["Ten pages.", 99], [`<br>${r("Still not sure.")}`, 103]] },
        { at: 106, s: "pornit", a: { i: 108 }, h: [["That's where", 106], [` ${l("Fulger")} started.`, 108]] },
        { at: 110, s: "ph_dorit", h: [["Take a photo.", 117], [` ${l("Ask.")}`, 119]] },
        { at: 120, s: "ph_vede", h: [["It sees.", 126], [`<br>${l("Tells you what's in it.")}`, 134]] },
        { at: 139, s: "ph_explica", h: [["Plain English.", 144], [`<br>${l("A few words.")}`, 147]] },
        { at: 150, s: "versiuni", a: { v: [["v0.3", 150], ["v0.8", 151], ["v1.3", 152]] }, h: [[l("Version after version."), 150]] },
        { at: 153, s: "masa", a: { l: [["What it is", 160], ["What it means", 163], ["Watch out for", 169]] }, h: [["What it is.", 158], [" What it means.", 161], [`<br>${l("What to watch out for.")}`, 167]] },
        { at: 172, s: "alege", a: { st: "EVERY DETAIL", iSt: 178, iAles: 183, dr: "WHAT YOU NEED", iDr: 191, stH: "TOT", drH: "UNUL" }, h: [["We chose:", 183], ["<br>what you ", 189], [l("need to know."), 191]] },
        { at: 194, s: "x_restul", a: { t1: 195, ok: 196 }, h: [["Short", 194], [` ${l("and clear.")}`, 196]] },
        { at: 197, s: "hub", a: { it: [["foto", "Looks", 199], ["chip", "Explains", 203], ["bula", "Answers", 206]], cr: 211 }, h: [["Looks.", 199], [" Explains.", 203], [" Answers.", 206], [`<br>${l("It keeps growing.")}`, 211]] },
        { at: 213, s: "parte", a: { tu: 218, pov: 221 }, h: [["Part of the", 218], [` ${l("story.")}`, 221]] },
        { at: 224, s: "final", a: { ap: 225, bar: 227, url: 229, pret: PRET } },
      ],
    },
  };

  const out = {};
  for (const [id, c] of Object.entries(NOU)) out[id] = { ...c, tr: TR };
  for (const [din, e] of Object.entries(EN)) {
    const ro = CLIPURI[din];
    out[`${din}-en`] = {
      ...ro, din, voce: `poveste/en/${e.voce}.mp3`, cuvinte: `poveste/en/${e.voce}-cuvinte.json`, ro: ro.cuvinte,
      out: `en/fulger-story-${e.out}.mp4`, tr: { ...TR, ...e.tr }, anc: e.anc || [],
      sc: ro.sc.map((s) => {
        const h = e.h[s.s];
        if (s.h && !h) throw new Error(`${din}-en: scena ${s.s} n-are titlu în engleză`);
        return { ...s, a: { ...(s.a || {}), ...(e.a[s.s] || {}) }, h };
      }),
    };
  }
  return out;
};

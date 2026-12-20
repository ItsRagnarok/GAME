// Clipul „ca la Valkof”: povestea întreagă pe o singură voce continuă (Riko),
// scene care se schimbă pe cuvinte exacte, titlu sus și subtitrare cuvânt cu cuvânt.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const FPS = 30, DIR = __dirname, OFF = 0.4;

const r = (x) => `<r>${x}</r>`, l = (x) => `<l>${x}</l>`;

const CLIPURI = {
  drum: {
    voce: "poveste/d.mp3", tema: "verde", cuvinte: "poveste/d-cuvinte.json",
    sc: [
      { at: 0, s: "cumpar", h: [["Ce face un asistent AI", 0], [`<br>atât de ${r("scump?")}`, 5]] },
      { at: 8, s: "reteta", h: [["Model", 12], [" + servere", 13], [` ${r("+ timp")}`, 15]] },
      { at: 18, s: "scena", h: [["Birouri.", 26], [" Reclame.", 28], [` ${r("Promovare.")}`, 33]] },
      { at: 34, s: "raft", h: [["Buni.", 40], [` ${r("Dar prea scumpi.")}`, 41]] },
      { at: 55, s: "oras" },
      { at: 60, s: "gand" },
      { at: 74, s: "gol", h: [["Fără birouri.", 75], [" Fără reclame.", 78]] },
      { at: 80, s: "esenta", h: [[l("Doar ce te ajută."), 80]] },
      { at: 84, s: "romana", h: [["Românește.", 86]] },
      { at: 95, s: "versiuni", h: [["Românește.", 95], [`<br>${l("Versiune după versiune.")}`, 95]] },
      { at: 98, s: "masa" },
      { at: 118, s: "legat", h: [["Mail.", 125], [" Calendar.", 126], [` ${l("Telefon.")}`, 128]] },
      { at: 129, s: "banda" },
      { at: 145, s: "leu", h: [[`${l("Sub 1 leu")} pe zi`, 148]] },
      { at: 154, s: "cantar", h: [["Bun.", 166], [` ${l("Preț corect.")}`, 174]] },
      { at: 175, s: "creste", h: [["Fulger 1.3", 183], [`<br>${l("Și tot crește.")}`, 184]] },
      { at: 187, s: "urmator" },
      { at: 197, s: "oameni" },
      { at: 207, s: "final" },
    ],
  },
  // Clipul 2: „Hârtia” (Albastru Electric). Fulger intră la „De aici a pornit Fulger” (cuvântul 83).
  hartia: {
    voce: "poveste/h.mp3", tema: "albastru", cuvinte: "poveste/h-cuvinte.json",
    sc: [
      { at: 0, s: "h_scrisoare", h: [["O scrisoare.", 4], [`<br>${r("O zi stricată.")}`, 10]] },
      { at: 13, s: "h_plic", h: [["Termene.", 18], [" Articole.", 19], [`<br>${r("Limbă de lemn.")}`, 23]] },
      { at: 30, s: "h_intrebari", h: [["Am greșit?", 35], [` ${r("Plătesc?")}`, 38], ["<br>Până când?", 40]] },
      { at: 41, s: "h_ajutor", h: [["Văr.", 46], [" Contabil.", 48], [" Internet.", 51]] },
      { at: 52, s: "h_seara", h: [["Buni.", 55], [`<br>${r("Dar nu la 10 seara.")}`, 69]] },
      { at: 71, s: "h_maine", h: [["Pe mâine.", 77], [`<br>${r("Prea târziu.")}`, 82]] },
      { at: 83, s: "pornit", a: { i: 87 }, h: [["De aici a pornit", 83], [` ${l("Fulger.")}`, 87]] },
      { at: 91, s: "h_dorit", h: [["O poză.", 96], [` ${l("Pe românește.")}`, 105]] },
      { at: 110, s: "romana", a: { h: [["ANAF", 116, 40, 250], ["PRIMĂRIA", 117, 410, 252], ["FACTURĂ", 118, 52, 400], ["CONTRACT", 119, 404, 404]] }, h: [[l("Limba hârtiilor:"), 114], ["<br>ANAF.", 116], [" Primărie.", 117], [" Facturi.", 118]] },
      { at: 120, s: "versiuni", a: { v: [["v0.3", 120], ["v0.8", 121], ["v1.3", 122]] }, h: [[l("Versiune după versiune."), 120]] },
      { at: 123, s: "masa", a: { l: [["Explică simplu", 128], ["Ce ai de făcut", 134], ["Amintește termenul", 139]] }, h: [["Simplu.", 128], [" Ce faci.", 134], [` ${l("Termenul.")}`, 139]] },
      { at: 143, s: "h_contabil", h: [["Nu înlocuiește contabilul.", 145], [`<br>${l("Îți spune când.")}`, 149]] },
      { at: 155, s: "alege", a: { st: "DOAR FIRME", iSt: 160, iAles: 162, dr: "ORICINE", iDr: 166, stH: "TURN", drH: "OAMENI" }, h: [["Am ales:", 162], ["<br>pentru ", 165], [l("oricine."), 166]] },
      { at: 172, s: "hub", a: { it: [["HARTIE", "Hârtii", 176], ["mail", "Mail", 178], ["cal", "Calendar", 181]], cr: 183 }, h: [["Hârtii.", 176], [" Mail.", 178], [" Calendar.", 181], [`<br>${l("Și tot crește.")}`, 183]] },
      { at: 185, s: "parte", a: { tu: 191, pov: 194 }, h: [["Parte din", 192], [` ${l("poveste.")}`, 194]] },
      { at: 195, s: "final", a: { ap: 200, bar: 201, url: 204 } },
    ],
  },
  // Clipul 3: „Uitatul” (Mov Cyber). Fulger intră la cuvântul 86.
  uitatul: {
    voce: "poveste/u.mp3", tema: "mov", cuvinte: "poveste/u-cuvinte.json",
    sc: [
      { at: 0, s: "u_uitat", h: [["Câte lucruri ai ", 0], [r("uitat"), 3], ["<br>săptămâna asta?", 4]] },
      { at: 19, s: "u_cap", h: [["Nu că nu-ți pasă.", 23], [`<br>${r("Prea multe deodată.")}`, 29]] },
      { at: 33, s: "u_liste", h: [["Liste.", 37], [" Notițe.", 38], [" Alarme.", 39], [`<br>${r("Zeci de alarme.")}`, 42]] },
      { at: 43, s: "u_bune", h: [["Bune.", 45], [`<br>${r("Dar le deschizi tu.")}`, 53]] },
      { at: 57, s: "u_obosit", h: [["Obosit.", 60], [` ${r("Uiți.")}`, 63]] },
      { at: 64, s: "u_tarziu", h: [["Afli ", 66], [r("prea târziu."), 67]] },
      { at: 86, s: "pornit", a: { i: 90 }, h: [["De aici a pornit", 86], [` ${l("Fulger.")}`, 90]] },
      { at: 93, s: "u_intrebat", h: [["Dacă și-ar aminti ", 97], [l("el?"), 99]] },
      { at: 103, s: "u_pasi", h: [["Răspunde.", 106], [" Ține minte.", 113], [`<br>${l("Scrie primul.")}`, 121]] },
      { at: 127, s: "u_suna", h: [["Când contează,", 130], [` ${l("te sună.")}`, 132]] },
      { at: 133, s: "u_ales", h: [[r("Toată ziua?"), 139], [`<br>${l("Doar când")}`, 144], [` ${l("merită.")}`, 146]] },
      { at: 149, s: "u_lasa", h: [["Tu ai destule.", 151], [`<br>${l("Lasă-l pe el.")}`, 154]] },
      { at: 158, s: "hub", a: { it: [["chip", "Ține minte", 160], ["mail", "Scrie primul", 163], ["telefon", "Te sună", 166]], cr: 168 }, h: [["Ține minte.", 160], [" Scrie primul.", 163], ["<br>Te sună.", 166], [` ${l("Și tot crește.")}`, 168]] },
      { at: 170, s: "parte", a: { tu: 176, pov: 179 }, h: [["Parte din", 177], [` ${l("poveste.")}`, 179]] },
      { at: 180, s: "final", a: { ap: 185, bar: 186, url: 189 } },
    ],
  },
  // Clipul 4: „Seara” (Portocaliu Foc). Fulger intră la cuvântul 83. Roșul „rău” e mai rece, ca să nu se confunde cu portocaliul.
  seara: {
    voce: "poveste/s.mp3", tema: "portocaliu", rosu: "#FF3D6A", cuvinte: "poveste/s-cuvinte.json",
    sc: [
      { at: 0, s: "s_ora", h: [["La ce oră se termină", 0], [`<br>${r("ziua de lucru?")}`, 7]] },
      { at: 14, s: "s_mesaje", h: [["Mailuri.", 16], [" Oferte.", 17], [" Facturi.", 18], [`<br>${r("Mesaje.")}`, 19]] },
      { at: 28, s: "s_firma", h: [["Șef.", 35], [" Secretară.", 37], [" Contabil.", 39]] },
      { at: 40, s: "s_seara", h: [["Seara.", 45], [" Obosit.", 46], [`<br>${r("Pe telefon.")}`, 48]] },
      { at: 49, s: "s_angaja", h: [["Un om bun", 57], [" te scapă.", 60], [`<br>${r("Dar costă un salariu.")}`, 68]] },
      { at: 74, s: "s_ora2", h: [["Încă o oră.", 79], [`<br>${r("Și încă una.")}`, 82]] },
      { at: 83, s: "pornit", a: { i: 87 }, h: [["De aici a pornit", 83], [` ${l("Fulger.")}`, 87]] },
      { at: 94, s: "s_dorit", h: [["Un ajutor.", 101], [`<br>${l("Fără un salariu.")}`, 106]] },
      { at: 107, s: "s_scrie", h: [["Scrie", 111], [` ${l("ca tine.")}`, 113]] },
      { at: 117, s: "s_citeste", h: [["Citește mailul.", 120], [`<br>${l("Pe scurt.")}`, 126]] },
      { at: 130, s: "s_agenda", h: [["Întâlniri.", 133], [` ${l("Scadențe.")}`, 138]] },
      { at: 139, s: "alege", a: { st: "FIRME MARI", iSt: 143, iAles: 146, dr: "FAC TOTUL SINGURI", iDr: 152, stH: "TURNURI", drH: "MAGAZIN" }, h: [["Am ales:", 146], ["<br>pentru ", 149], [l("cei care fac totul"), 150], [` ${l("singuri.")}`, 154]] },
      { at: 155, s: "hub", a: { it: [["creion", "Scrie", 156], ["mail", "Citește", 157], ["cal", "Amintește", 159], ["telefon", "Te sună", 162]], cr: 167 }, h: [["Scrie.", 156], [" Citește.", 157], [" Amintește.", 159], ["<br>Te sună.", 162], [` ${l("Și tot crește.")}`, 167]] },
      { at: 169, s: "parte", a: { tu: 175, pov: 178 }, h: [["Parte din", 176], [` ${l("poveste.")}`, 178]] },
      { at: 179, s: "final", a: { ap: 184, bar: 185, url: 188, linie: ["Și ia-ți serile înapoi.", 192] } },
    ],
  },
  // Clipul 5: „Mesajul” (Alb Pur). Fulger intră la cuvântul 93. Cu alb, cuvintele „bune” din titlu se marchează (marcaj).
  // „lansare” (opțional, pe final): banda arată doar prețul, iar sub ea scrie până când e preț de lansare.
  mesajul: {
    voce: "poveste/m.mp3", tema: "alb", marcaj: true, cuvinte: "poveste/m-cuvinte.json",
    sc: [
      { at: 0, s: "m_scrie", h: [["De câte ori ai ", 0], [r("rescris"), 4], ["<br>același mesaj?", 6]] },
      { at: 8, s: "m_cui", h: [["Proprietar.", 10], [" Bancă.", 13], [`<br>${r("Un client.")}`, 17]] },
      { at: 21, s: "m_rescrie", h: [["Prea dur.", 25], [" Șters.", 27], [`<br>${r("Prea moale.")}`, 34]] },
      { at: 44, s: "m_variante", h: [[r("Zece variante."), 44], ["<br>Trei rânduri.", 47]] },
      { at: 49, s: "m_prieten", h: [["Un prieten bun.", 56], [`<br>${r("Dar scrie ca el.")}`, 65]] },
      { at: 71, s: "m_ciorne", h: [["Netrimis.", 84], [` ${r("În ciorne.")}`, 86], ["<br>Până mâine.", 88]] },
      { at: 93, s: "pornit", a: { i: 97 }, h: [["De aici a pornit", 93], [` ${l("Fulger.")}`, 97]] },
      { at: 98, s: "m_dorit", h: [["Spui ce vrei.", 104], [`<br>${l("Gata scris.")}`, 112]] },
      { at: 117, s: "m_invata", h: [["Scrie clar.", 123], [`<br>${l("Cu cuvintele tale.")}`, 132]] },
      { at: 134, s: "versiuni", a: { v: [["v0.3", 134], ["v0.8", 135], ["v1.3", 136]] }, h: [[l("Versiune după versiune."), 134]] },
      { at: 137, s: "masa", a: { l: [["Sună a tine", 143], ["Politicos, nu slab", 150], ["Scurt", 154]] }, h: [["A tine.", 143], [" Politicos.", 146], [` ${l("Scurt.")}`, 154]] },
      { at: 155, s: "alege", a: { st: "CA LA CARTE", iSt: 163, iAles: 165, dr: "CA TINE", iDr: 169, stH: "CARTE", drH: "TU" }, h: [["Am ales:", 165], ["<br>să scrie ", 167], [l("ca tine."), 169]] },
      { at: 170, s: "hub", a: { it: [["creion", "Scrie", 172], ["mail", "Mailul", 175], ["chip", "Ține minte", 178]], cr: 183 }, h: [["Scrie.", 172], [" Mailul.", 175], [" Ține minte.", 178], [`<br>${l("Și tot crește.")}`, 183]] },
      { at: 185, s: "parte", a: { tu: 191, pov: 194 }, h: [["Parte din", 192], [` ${l("poveste.")}`, 194]] },
      { at: 195, s: "final", a: { ap: 200, bar: 201, url: 204, lansare: "preț de lansare, până pe 31 ianuarie 2027" } },
    ],
  },
  // Clipul 6: „Mâinile” (Roz Electrizant). Fulger intră la cuvântul 95. Roșul „rău” trage spre portocaliu, ca să nu se confunde cu rozul.
  mainile: {
    voce: "poveste/n.mp3", tema: "roz", rosu: "#FF7A3D", cuvinte: "poveste/n-cuvinte.json",
    sc: [
      { at: 0, s: "n_maini", h: [["Cât din ziua ta", 0], ["<br>cu mâinile ", 5], [r("ocupate?"), 7]] },
      { at: 8, s: "n_ocupat", h: [["Gătești.", 8], [" Sacoșe.", 10], ["<br>Copilul.", 12], [` ${r("Vase.")}`, 15]] },
      { at: 17, s: "n_gand", h: [["Un gând:", 23], ["<br>Service.", 28], [" Plată.", 31], [` ${r("Răspuns.")}`, 35]] },
      { at: 37, s: "n_tasta", h: [["Totul se ", 41], [r("scrie."), 43], ["<br>Cu un deget.", 46]] },
      { at: 51, s: "n_incolo", h: [["Mai încolo.", 58], [`<br>${r("Gândul a dispărut.")}`, 64]] },
      { at: 65, s: "n_notite", h: [["Notițe vocale.", 66], [" Ajută.", 68], [`<br>${r("Le asculți tu.")}`, 75]] },
      { at: 88, s: "n_lista", h: [[r("Lista din cap"), 90], ["<br>tot crește.", 93]] },
      { at: 95, s: "pornit", a: { i: 99 }, h: [["De aici a pornit", 95], [` ${l("Fulger.")}`, 99]] },
      { at: 100, s: "n_dorit", h: [["Doar să ", 108], [l("vorbești."), 110]] },
      { at: 111, s: "n_asculta", h: [["Ascultă.", 117], [`<br>${l("Te înțelege.")}`, 125]] },
      { at: 126, s: "n_voce", h: [["Răspunde", 128], [` ${l("cu voce.")}`, 133]] },
      { at: 135, s: "n_suna", h: [["Te sună,", 138], [` ${l("când contează.")}`, 141], ["<br>Ține minte.", 144]] },
      { at: 149, s: "versiuni", a: { v: [["v0.3", 149], ["v0.8", 150], ["v1.3", 151]] }, h: [[l("Versiune după versiune."), 149]] },
      { at: 152, s: "alege", a: { st: "DOAR SCRIE", iSt: 157, iAles: 159, dr: "ȘI VORBEȘTE", iDr: 164, stH: "TASTE", drH: "VOCE" }, h: [["Am ales:", 159], ["<br>să și ", 162], [l("vorbească."), 164]] },
      { at: 165, s: "n_tu", h: [["Tu vorbești.", 165], [`<br>${l("El ține minte.")}`, 167]] },
      { at: 170, s: "hub", a: { it: [["mic", "Ascultă", 171], ["voce", "Vorbește", 172], ["chip", "Ține minte", 173], ["telefon", "Te sună", 177]], cr: 180 }, h: [["Ascultă.", 171], [" Vorbește.", 172], [" Ține minte.", 173], ["<br>Te sună.", 177], [` ${l("Și tot crește.")}`, 180]] },
      { at: 181, s: "parte", a: { tu: 187, pov: 190 }, h: [["Parte din", 188], [` ${l("poveste.")}`, 190]] },
      { at: 191, s: "final", a: { ap: 196, bar: 197, url: 200, lansare: "preț de lansare, până pe 31 ianuarie 2027" } },
    ],
  },
  // Clipul 7: „Dimineața” (Verde Neon). Fulger intră la cuvântul 95.
  dimineata: {
    voce: "poveste/i.mp3", tema: "verde", cuvinte: "poveste/i-cuvinte.json",
    sc: [
      { at: 0, s: "i_trezit", h: [["Primul lucru", 2], [`<br>${r("dimineața?")}`, 8]] },
      { at: 20, s: "i_notif", h: [["Mailuri.", 20], [" Notificări.", 21], ["<br>Calendar.", 22], [` ${r("Grupul.")}`, 24]] },
      { at: 30, s: "i_cauta", h: [["Ce contează azi?", 32], [`<br>${r("Printre o sută.")}`, 36]] },
      { at: 42, s: "i_scapa", h: [[r("Îți scapă ceva."), 45]] },
      { at: 59, s: "i_aplicatii", h: [["Bune.", 61], [" Fiecare cu partea ei.", 65], [`<br>${r("Le pui tu cap la cap.")}`, 73]] },
      { at: 77, s: "i_fuga", h: [["7 dimineața.", 78], [" Pe fugă.", 90], [`<br>${r("Cafeaua se răcește.")}`, 92]] },
      { at: 95, s: "pornit", a: { i: 99 }, h: [["De aici a pornit", 95], [` ${l("Fulger.")}`, 99]] },
      { at: 100, s: "i_dorit", h: [["Un singur lucru:", 107], [`<br>${l("Ce am azi?")}`, 109]] },
      { at: 118, s: "i_legat", h: [["Mail.", 124], [` ${l("Calendar.")}`, 127]] },
      { at: 128, s: "i_memento", h: [["Îți amintește", 130], [`<br>${l("la ora cerută.")}`, 136]] },
      { at: 138, s: "i_primul", h: [["Are ceva de spus?", 141], [`<br>${l("Îți scrie primul.")}`, 145]] },
      { at: 148, s: "versiuni", a: { v: [["v0.3", 148], ["v0.8", 149], ["v1.3", 150]] }, h: [[l("Versiune după versiune."), 148]] },
      { at: 151, s: "alege", a: { st: "TOT", iSt: 156, iAles: 158, dr: "CE CONTEAZĂ", iDr: 163, stH: "TOT", drH: "UNUL" }, h: [["Am ales:", 158], ["<br>doar ", 161], [l("ce contează."), 163]] },
      { at: 164, s: "i_restul", h: [["Restul poate ", 164], [l("aștepta."), 166]] },
      { at: 167, s: "hub", a: { it: [["mail", "Mailul", 170], ["cal", "Calendarul", 173], ["clopotel", "Scrie primul", 177]], cr: 180 }, h: [["Mail.", 170], [" Calendar.", 173], [" Scrie primul.", 177], [`<br>${l("Și tot crește.")}`, 180]] },
      { at: 181, s: "parte", a: { tu: 187, pov: 190 }, h: [["Parte din", 188], [` ${l("poveste.")}`, 190]] },
      { at: 191, s: "final", a: { ap: 196, bar: 197, url: 200, lansare: "preț de lansare, până pe 31 ianuarie 2027" } },
    ],
  },
};

// Versiunile în engleză (id-uri „<clip>-en”), construite din clipurile de mai sus.
Object.assign(CLIPURI, require("./poveste2-en.cjs")(CLIPURI, r, l));
// Tăieturile de 15 s, 30 s și bumperele de 6 s (și poveștile englezești cu finalul refăcut), din clipurile de mai sus.
Object.assign(CLIPURI, require("./taieturi.cjs")(CLIPURI, r, l));
// Seria educativă „Pe înțeles” / „In Plain English” (lecții EP-01..EP-07), cu voce proprie; vezi lectii.cjs.
Object.assign(CLIPURI, require("./lectii.cjs")(r, l));
// Demo-urile DM-01..DM-07 (RO și EN): o funcție în 15–20 s, cu degetul care apasă la început (vocea intră după c.off secunde).
Object.assign(CLIPURI, require("./demo.cjs")(r, l));

// Tăietura: păstrează doar propozițiile din c.taie („P00”, „P13”, „pret”), lipite cu 0,25 s de liniște între bucăți
// (propozițiile vecine rămân lipite cum sunt în voce). În engleză, c.voceFinal înlocuiește propoziția cu prețul.
// Pagina primește c.cut ([a,b,d,k]: secundele a–b din vocea întreagă ajung la d, cu viteza k) și mută pe ele tot ce era legat de timp.
const PAUZA = 0.25;
function taieVoce(id, c, w) {
  const S = [[0, 0]];
  w.forEach((x, i) => { S[S.length - 1][1] = i; if (/[.?!]["”]?$/.test(x.w) && i + 1 < w.length) S.push([i + 1, i + 1]); });
  let pretK = -1; S.forEach(([f], k) => { if (/^(Douăzeci|Twenty-five|Five)$/i.test(w[f].w)) pretK = k; });
  const ks = [...new Set(c.taie.map((x) => (x === "pret" ? pretK : +x.slice(1))))].sort((a, b) => a - b);
  if (ks.some((k) => !(k >= 0 && k < S.length))) throw new Error(`${id}: propoziție inexistentă în ${c.taie}`);
  const marg = (f, l) => {
    const ga = f > 0 ? w[f].s - w[f - 1].e : 0.16, gb = l + 1 < w.length ? w[l + 1].s - w[l].e : 0.5;
    return [Math.max(0, w[f].s - Math.min(0.08, ga / 2)), w[l].e + Math.min(0.14, gb / 2)];
  };
  const runs = [];
  for (const k of ks) { const z = runs[runs.length - 1]; if (z && z[1] === k - 1 && !(c.voceFinal && (k === pretK || z[1] === pretK))) z[1] = k; else runs.push([k, k]); }
  const P = []; let d = 0;
  for (const [k0, k1] of runs) {
    const [ma, mb] = marg(S[k0][0], S[k1][1]);
    if (c.voceFinal && k0 === pretK) {
      const fw = JSON.parse(fs.readFileSync(`${DIR}/${c.voceFinal.cuvinte}`, "utf8"));
      const len = fw[fw.length - 1].e + 0.15;
      P.push({ src: c.voceFinal.voce, a: 0, b: len, ma, mb, d, q: len / (mb - ma), gain: c.voceFinal.gain || 0, sfarsit: d + fw[fw.length - 1].e });
      d += len + PAUZA;
    } else {
      P.push({ src: c.voce, a: ma, b: mb, ma, mb, d, q: 1, gain: 0, sfarsit: d + w[S[k1][1]].e - ma });
      d += mb - ma + PAUZA;
    }
  }
  const taiat = w.map(() => 1);
  for (const k of ks) for (let i = S[k][0]; i <= S[k][1]; i++) taiat[i] = 0;
  return { cut: P.map((p) => [p.ma, p.mb, p.d, p.q]), taiat, P, sfarsit: P[P.length - 1].sfarsit };
}
// Vocea tăiată, ca wav: bucățile din mp3, cu o atenuare scurtă la capete, și liniște între ele.
async function voceTaiata(id, P) {
  const surse = [...new Set(P.map((p) => p.src))];
  const f = [], et = [];
  P.forEach((p, k) => {
    const len = p.b - p.a;
    f.push(`[${surse.indexOf(p.src)}:a]atrim=start=${p.a.toFixed(3)}:end=${p.b.toFixed(3)},asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=mono,afade=t=in:d=0.012,afade=t=out:st=${(len - 0.03).toFixed(3)}:d=0.03,volume=${p.gain}dB[p${k}]`);
    et.push(`[p${k}]`);
    if (k + 1 < P.length) { f.push(`aevalsrc=0:d=${(P[k + 1].d - p.d - len).toFixed(3)}:s=44100,aformat=channel_layouts=mono[g${k}]`); et.push(`[g${k}]`); }
  });
  f.push(`${et.join("")}concat=n=${et.length}:v=0:a=1[o]`);
  const out = `/tmp/poveste2-${id}-voce.wav`;
  await run(["-y", "-v", "error", ...surse.flatMap((x) => ["-i", `${DIR}/${x}`]), "-filter_complex", f.join(";"), "-map", "[o]", out]);
  return out;
}

// Leagă vocea engleză de scenele românești: ancore la începutul fiecărei propoziții (+ cele din „anc”),
// titlurile cu cuvinte în loc de indici se caută în vocea engleză.
function engleza(id, c, wr, w) {
  const norm = (x) => x.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9']/g, "");
  const sb = (a) => { const s = [0]; a.forEach((x, i) => { if (/[.?!]["”]?$/.test(x.w) && i + 1 < a.length) s.push(i + 1); }); return s; };
  const A = sb(wr), B = sb(w);
  if (A.length !== B.length) throw new Error(`${id}: ${A.length} propoziții în română, ${B.length} în engleză`);
  const prop = (i) => { let k = 0; while (k + 1 < A.length && A[k + 1] <= i) k++; return k; };
  const cauta = (x, de, pana = w.length) => { for (let j = de; j < pana; j++) if (norm(w[j].w) === norm(x)) return j; return -1; };
  const extra = [...c.anc];
  for (const s of c.sc) if (s.s === "pornit" && s.a && s.a.i != null) extra.push([s.a.i, "fulger"]);
  const H = A.map((x, k) => [x, B[k]]);
  for (const [ri, x] of extra) {
    const k = prop(ri), j = cauta(x, B[k], k + 1 < B.length ? B[k + 1] : w.length);
    if (j < 0) throw new Error(`${id}: „${x}” nu e în propoziția ${k}`);
    const v = H.findIndex((h) => h[0] === ri); if (v >= 0) H[v] = [ri, j]; else H.push([ri, j]);
  }
  H.sort((a, b) => a[0] - b[0]); H.push([wr.length, w.length]);
  for (let k = 1; k < H.length; k++) if (H[k][1] < H[k - 1][1]) throw new Error(`${id}: ancore în ordine greșită la ${H[k][0]}`);
  const sc = c.sc.map((s) => {
    if (!s.h) return s;
    let dupa = B[prop(s.at)] - 1;
    const h = s.h.map(([x, i]) => { if (typeof i === "number") return [x, i]; const j = cauta(i, dupa + 1); if (j < 0) throw new Error(`${id}/${s.s}: nu găsesc „${i}”`); dupa = j; return [x, j]; });
    return { ...s, h };
  });
  const fin = c.sc[c.sc.length - 1].at + 1, fara = (H.find((h) => h[0] === fin) || [0, B[prop(fin)]])[1];
  return { H, sc, fara };
}

const run = (args) => new Promise((res, rej) => { const p = spawn("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] }); p.on("close", (c) => (c ? rej(new Error("ffmpeg " + c)) : res())); });
(async () => {
  const b = await chromium.launch();
  const ids = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  const proba = process.argv.includes("--proba");
  for (const id of ids.length ? ids : Object.keys(CLIPURI)) {
    const c = CLIPURI[id];
    const w = JSON.parse(fs.readFileSync(`${DIR}/${c.cuvinte}`, "utf8"));
    const off = c.off ?? OFF; // c.off: când intră vocea (demo-urile au 1,5 s fără voce la început)
    let final = +(off + w[w.length - 1].e + 3).toFixed(2);
    const TEME = { verde: "#C6FF4A", albastru: "#00D2FF", mov: "#A35CF0", alb: "#F4F4F1", portocaliu: "#FF6B00", roz: "#FF2E93" };
    const tema = c.tema || "verde";
    const TL = { off, w, sc: c.sc, final, fara: c.fara ?? c.sc[c.sc.length - 1].at + 1, c: TEME[tema], r: c.rosu, mk: c.marcaj, tr: c.tr };
    if (c.ro) { const e = engleza(id, c, JSON.parse(fs.readFileSync(`${DIR}/${c.ro}`, "utf8")), w); Object.assign(TL, { sc: e.sc, fara: e.fara, h: e.H, tr: c.tr }); }
    // Lecțiile: cardul final vine după voce (un cuvânt gol, la 0,7 s după ultimul), subtitrarea merge până la capăt, eticheta seriei sus.
    if (c.lectie) { const e = w[w.length - 1].e; TL.w = [...w, { w: "", s: e + 0.7, e: e + 0.75 }]; TL.fara = w.length; final = TL.final = +(OFF + e + 0.7 + (c.hold ?? 3.2)).toFixed(2); TL.serie = c.serie; }
    let voce = `${DIR}/${c.voce}`;
    if (c.taie) {
      const z = taieVoce(id, c, w);
      final = c.dur || +(OFF + z.sfarsit + (c.hold ?? 2.4)).toFixed(2);
      Object.assign(TL, { cut: z.cut, taiat: z.taiat, final });
      if (!proba) voce = await voceTaiata(id, z.P);
    }
    const html = fs.readFileSync(`${DIR}/poveste2.html`, "utf8").replace("/*TEMA*/", `localStorage.setItem("fulger-tema",${JSON.stringify(tema)})`).replace("/*TL*/", `window.TL=${JSON.stringify(TL)};`);
    const pagina = `${DIR}/.p2-${id}.html`;
    fs.writeFileSync(pagina, html);
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: proba ? 1 : 2 });
    p.on("pageerror", (e) => console.log(id, "EROARE", e.message));
    await p.goto(`file://${pagina}`);
    await p.evaluate(() => document.fonts.ready);
    const dur = await p.evaluate(() => window.DUR);
    if (proba) {
      const tS = (i) => { if (!TL.h) return off + TL.w[i].s; const H = TL.h, tH = (j) => (j < w.length ? OFF + w[j].s : OFF + w[w.length - 1].e); let k = 0; while (k + 1 < H.length && H[k + 1][0] <= i) k++; if (k + 1 >= H.length) return tH(H[k][1]); return tH(H[k][1]) + (tH(H[k + 1][1]) - tH(H[k][1])) * (i - H[k][0]) / (H[k + 1][0] - H[k][0]); };
      // TARZIU=1: cadrul de la sfârșitul fiecărei scene, în loc de mijloc
      const ts = process.env.T ? process.env.T.split(",").map(Number) : c.sc.map((s, k) => { const nx = c.sc[k + 1] ? tS(c.sc[k + 1].at) : final; return process.env.TARZIU ? nx - 0.35 : (tS(s.at) + nx) / 2 + 0.4; });
      for (const [k, tt] of ts.entries()) { await p.evaluate((x) => window.seek(x), tt); await p.screenshot({ path: `/tmp/claude-0/s/066295068872/scratchpad/q-${id}-${String(k).padStart(2, "0")}.png` }); }
      console.log(id, "probă", ts.length, "cadre", dur.toFixed(1) + "s");
      await p.close(); fs.unlinkSync(pagina); continue;
    }
    const iesire = `${DIR}/${c.out || `fulger-poveste-${id}.mp4`}`;
    fs.mkdirSync(require("path").dirname(iesire), { recursive: true });
    const mut = `/tmp/poveste2-${id}-mut.mp4`, wav = `/tmp/poveste2-${id}.wav`;
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", mut]);
    const n = Math.round(dur * FPS);
    for (let i = 0; i < n; i++) {
      await p.evaluate((x) => window.seek(x), i / FPS);
      const buf = await p.screenshot({ type: "jpeg", quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r2) => ff.stdin.once("drain", r2));
    }
    ff.stdin.end();
    await new Promise((r2) => ff.on("close", r2));
    fs.writeFileSync(wav, Buffer.from(await p.evaluate(() => window.pista()), "base64"));
    const ms = Math.round(off * 1000);
    const mix = `[2:a]adelay=${ms}|${ms},volume=1.5[v];[1:a]volume=0.5[f];[f][v]amix=inputs=2:normalize=0[m];[m]loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:${dur.toFixed(2)}[a]`;
    await run(["-y", "-v", "error", "-i", mut, "-i", wav, "-i", voce, "-filter_complex", mix, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", iesire]);
    fs.unlinkSync(pagina);
    console.log(id, dur.toFixed(1) + "s", n, "cadre");
    await p.close();
  }
  await b.close();
})();

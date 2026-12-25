import "server-only";
import { acordRetras } from "./acord";
import { loadChogni, saveChogni, trimiteApel } from "./chogni";
import { q } from "./d1";
import { limbaCont } from "./limba";
import { saveOwn, type Conv } from "./memorie";
import { publishLater, sendPush } from "./push";
import { peCeas, urmatorul, type Repeta } from "./repeta";
import { acelasiMemento, desprece } from "./tacere-reguli";

// Mementouri: „amintește-mi mâine la 9 să…”. QStash ne trezește la ora aia; atunci Fulger scrie în chat
// și trimite notificare. QStash ține cel mult 7 zile, așa că pentru mai târziu ne trezim și reprogramăm.
// „Sună-mă la 16:35 să…”: același memento, cu „suna”. La ora aia îl sună, dacă are Chogni pornit; altfel îi scrie.

export type Memento = { account: string; at: number; mesaj: string; conv: Conv; id?: string; suna?: boolean; /** Se repetă. Stă doar în listă: trezirea se uită acolo. */ rep?: Repeta };

// Lista mementourilor care urmează, per cont (în baza de date, la „mementouri”): ca Fulger să știe
// ce a pus deja, să nu le pună de două ori și să poată spune omului ce are programat.
// „anulat”: omul s-a răzgândit. Rămâne în listă până trece ora, ca trezirea deja programată să știe că nu mai are ce trimite.
type Pus = { id: string; at: number; mesaj: string; conv: Conv; suna?: boolean; anulat?: boolean; rep?: Repeta };
/** Câte pot aștepta deodată: lista ține 50, iar unul căzut din ea nu s-ar mai repeta. */
export const MAX_MEMENTOURI = 40;
/** Aruncă eroarea dacă baza de date nu răspunde: o listă goală din greșeală ar fi scrisă peste cea adevărată. */
async function lista(account: string): Promise<Pus[]> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'mementouri'", [account]);
  try {
    const v = r ? (JSON.parse(r.value) as Pus[]) : [];
    return Array.isArray(v) ? v.filter((m) => m && typeof m.at === "number") : [];
  } catch {
    return [];
  }
}
const scrieLista = (account: string, l: Pus[]) =>
  q("INSERT INTO settings (account, key, value) VALUES (?, 'mementouri', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, JSON.stringify(l.slice(-50))]);

// Unul care se repetă rămâne și dacă i-a trecut ora: îl duce mai departe trezirea sau invieRepetate.
const nuPreaVechi = (m: Pus) => (m.rep && !m.anulat) || m.at > Date.now() - 3600_000;

/** Mementourile care urmează (cele trecute de mai bine de o oră și cele anulate se scot). */
export async function mementouriCont(account: string): Promise<Pus[]> {
  return (await lista(account)).filter((m) => nuPreaVechi(m) && !m.anulat).sort((a, b) => a.at - b.at);
}

// Fulger poate pune două mementouri deodată (din același mesaj): pe rând pentru fiecare cont, altfel al doilea ar scrie lista peste primul.
const laRand = new Map<string, Promise<unknown>>();
function peRand<T>(account: string, f: () => Promise<T>): Promise<T> {
  const eu = (laRand.get(account) ?? Promise.resolve()).catch(() => {}).then(f);
  laRand.set(account, eu);
  return eu.finally(() => {
    if (laRand.get(account) === eu) laRand.delete(account);
  });
}

/** Pune mementoul, dacă nu e deja același la aceeași oră (±10 minute; la apeluri ±2, vezi `acelasi`). Întoarce cel existent, dacă era.
 *  „suna” dat la unul care era deja pus îl schimbă pe cel pus (ex. „nu-mi scrie, sună-mă”). */
export const puneMemento = (m: Memento, origin: string): Promise<{ deja: Pus | null; schimbat?: boolean; plin?: boolean }> => peRand(m.account, () => pune(m, origin));

/** E cel pus deja? Două apeluri la zece minute distanță sunt două apeluri („sună-mă la 7 și încă o dată la 7:10”), iar unul fără subiect
 *  („sună-mă la 19:05”) nu e mementoul de la 19:00: la ele contează ora, cu loc doar pentru același lucru pus de două ori. */
const acelasi = (x: Pus, m: Memento) =>
  Math.abs(x.at - m.at) <= (m.suna || x.suna || !desprece(x.mesaj).length || !desprece(m.mesaj).length ? 2 : 10) * 60_000 && acelasiMemento(x.mesaj, m.mesaj);

/** Omul s-a răzgândit („lasă, nu mă mai suna”): cel mai apropiat de ora aia (±10 minute) nu mai pleacă. Întoarce ce a anulat, sau null. */
export const anuleazaMemento = (account: string, at: number, mesaj?: string): Promise<Pus | null> =>
  peRand(account, async () => {
    const l = (await lista(account)).filter(nuPreaVechi);
    // Unul care se repetă: contează ora de pe ceas și despre ce e, nu ziua pe care o spune omul.
    const rep = repetat(l, at, mesaj);
    if (rep) {
      await scrieLista(account, l.filter((x) => x !== rep));
      return rep;
    }
    const langa = l.filter((x) => !x.anulat && x.at > Date.now() - 60_000 && Math.abs(x.at - at) <= 10 * 60_000).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at));
    // Două la aceeași oră („pastila” și „sun-o pe mama”): după mesaj, dacă l-a dat.
    const cel = (mesaj && desprece(mesaj).length ? langa.find((x) => x.at === langa[0].at && acelasiMemento(x.mesaj, mesaj)) : null) ?? langa[0];
    if (!cel) return null;
    await scrieLista(account, l.map((x) => (x === cel ? { ...x, anulat: true } : x)));
    return cel;
  });

/** Cel care se repetă și de care e vorba: la ora asta (±10 minute) și, dacă sunt mai mulți, cu același subiect. */
function repetat(l: Pus[], at: number, mesaj?: string): Pus | undefined {
  const minute = (o: string) => Number(o.slice(0, 2)) * 60 + Number(o.slice(3));
  const ora = minute(peCeas(at).ora);
  const r = l.filter((x) => x.rep && !x.anulat);
  const langa = r.filter((x) => Math.abs(minute(x.rep!.ora) - ora) <= 10);
  const laFel = (x: Pus) => !!mesaj && desprece(mesaj).length > 0 && acelasiMemento(x.mesaj, mesaj);
  // Un memento de o singură dată, chiar la momentul ăsta și despre același lucru, are întâietate.
  if (l.some((x) => !x.rep && !x.anulat && Math.abs(x.at - at) <= 10 * 60_000 && (!mesaj || laFel(x)))) return undefined;
  const potrivite = r.filter(laFel);
  return langa.find(laFel) ?? (potrivite.length === 1 ? potrivite[0] : langa.length === 1 && (!mesaj || !desprece(mesaj).length) ? langa[0] : undefined);
}

/** „Mâine nu”: sare doar ziua aia, restul rămân. Întoarce mementoul, cu ziua următoare, sau null. */
export const sareMemento = (account: string, at: number, mesaj: string | undefined, origin: string): Promise<Pus | null> =>
  peRand(account, async () => {
    const l = (await lista(account)).filter(nuPreaVechi);
    const x = repetat(l, at, mesaj);
    if (!x) return null;
    const zi = peCeas(at).zi;
    const rep: Repeta = { ...x.rep!, fara: [...(x.rep!.fara ?? []).filter((z) => z >= peCeas(Date.now()).zi), zi] };
    if (peCeas(x.at).zi !== zi) {
      const nou = { ...x, rep };
      await scrieLista(account, l.map((y) => (y === x ? nou : y)));
      return nou;
    }
    return mutaMaiDeparte(account, l, { ...x, rep }, x, origin);
  });

/** Cel care se repetă trece la data următoare: cu alt număr, ca trezirea veche să nu mai aibă ce trimite. Se cheamă din peRand. */
async function mutaMaiDeparte(account: string, l: Pus[], x: Pus, vechi: Pus, origin: string): Promise<Pus | null> {
  const at = urmatorul(x.rep!, Math.max(Date.now(), vechi.at));
  if (!at) {
    await scrieLista(account, l.filter((y) => y !== vechi));
    return null;
  }
  const nou: Pus = { ...x, id: Math.random().toString(36).slice(2, 10), at };
  await scrieLista(account, l.map((y) => (y === vechi ? nou : y)));
  try {
    await programeazaMemento({ account, id: nou.id, at, mesaj: nou.mesaj, conv: nou.conv, ...(nou.suna ? { suna: true } : {}), rep: nou.rep }, origin);
  } catch (err) {
    await scrieLista(account, l).catch(() => {});
    throw err;
  }
  return nou;
}

/** Plasa de siguranță, din sfert în sfert de oră: unul care se repetă, dar a cărui trezire s-a pierdut, pornește la loc. */
export async function invieRepetate(origin: string): Promise<number> {
  const rows = await q<{ account: string }>("SELECT account FROM settings WHERE key = 'mementouri' AND value LIKE '%\"rep\"%'");
  let n = 0;
  for (const { account } of rows)
    await peRand(account, async () => {
      for (const x of (await lista(account)).filter((m) => m.rep && !m.anulat && m.at < Date.now() - 20 * 60_000)) {
        await mutaMaiDeparte(account, await lista(account).then((l) => l.map((y) => (y.id === x.id ? x : y))), x, x, origin);
        n++;
      }
    }).catch((err) => console.error("Memento repetat:", err));
  return n;
}

async function pune(m: Memento, origin: string): Promise<{ deja: Pus | null; schimbat?: boolean; plin?: boolean }> {
  const l = (await lista(m.account)).filter(nuPreaVechi);
  // Cel a cărui oră a trecut a plecat deja: „mai sună-mă peste cinci minute” e altul.
  const deja = l.find((x) => !x.anulat && x.at > Date.now() && acelasi(x, m)) ?? null;
  if (deja) {
    // Era pus o dată și acum îl vrea repetat (sau altfel repetat): se schimbă cel pus.
    const altRep = !!m.rep && JSON.stringify(m.rep) !== JSON.stringify(deja.rep);
    const altSuna = m.suna !== undefined && m.suna !== !!deja.suna;
    if (!altRep && !altSuna) return { deja };
    if (altRep) {
      // Trezirea veche nu știe că se repetă: îi lăsăm semn că nu mai are ce trimite și punem alta.
      const nou: Pus = { ...deja, id: Math.random().toString(36).slice(2, 10), at: m.at, rep: m.rep, ...(altSuna ? { suna: m.suna } : {}) };
      await scrieLista(m.account, [...l.map((x) => (x === deja ? { ...x, rep: undefined, anulat: true } : x)), nou]);
      try {
        await programeazaMemento({ account: m.account, id: nou.id, at: nou.at, mesaj: nou.mesaj, conv: nou.conv, ...(nou.suna ? { suna: true } : {}), rep: nou.rep }, origin);
      } catch (err) {
        await scrieLista(m.account, l).catch(() => {});
        throw err;
      }
      return { deja: nou, schimbat: true };
    }
    const nou = { ...deja, suna: m.suna };
    await scrieLista(m.account, l.map((x) => (x === deja ? nou : x)));
    return { deja: nou, schimbat: true };
  }
  const id = Math.random().toString(36).slice(2, 10);
  if (l.filter((x) => !x.anulat).length >= MAX_MEMENTOURI) return { deja: null, plin: true };
  await programeazaMemento({ ...m, id }, origin);
  await scrieLista(m.account, [...l, { id, at: m.at, mesaj: m.mesaj, conv: m.conv, ...(m.suna ? { suna: true } : {}), ...(m.rep ? { rep: m.rep } : {}) }]);
  return { deja: null };
}

const MAX_DELAY = 7 * 24 * 3600 - 120;
export const MAX_MEMENTO_ZILE = 60;

export async function programeazaMemento(m: Memento, origin: string) {
  const delay = Math.min(MAX_DELAY, Math.max(5, (m.at - Date.now()) / 1000));
  await publishLater(`${origin}/api/fulger/memento`, m, delay);
}

/** Trezirea: dacă nu e încă ora (memento peste 7 zile), mai așteaptă; altfel scrie și trimite notificarea. */
export async function trimiteMemento(m: Memento, origin: string): Promise<string> {
  if (m.at - Date.now() > 90_000) {
    await programeazaMemento(m, origin);
    return "amânat";
  }
  // Cum a rămas în listă: omul poate a anulat sau a schimbat între timp din „scrie-mi” în „sună-mă” (sau invers).
  // Dacă nu e în listă, pleacă așa cum a fost pus: mai bine vine, decât să se piardă.
  const pus = (await lista(m.account)).find((x) => (m.id ? x.id === m.id : x.at === m.at && x.mesaj === m.mesaj));
  if (pus?.anulat) return "scos";
  // Unul care se repetă și nu mai e în listă: omul l-a scos, l-a sărit sau a trecut deja la data următoare.
  if (m.rep && !pus) return "scos";
  const suna = pus ? !!pus.suna : !!m.suna;
  const s = await loadChogni(m.account);
  const semn = await iaSemnul(m).catch(() => null);
  if (semn === "") return "dublură";
  try {
    // Întâi îl punem pe următorul: dacă nu se poate, încercăm iar totul, ca lanțul să nu se rupă.
    if (pus?.rep) await peRand(m.account, async () => {
      const l = await lista(m.account);
      const x = l.find((y) => y.id === pus.id);
      if (x) await mutaMaiDeparte(m.account, l, x, x, origin);
    });
  } catch (err) {
    if (semn) await lasaSemnul(m, semn).catch(() => {});
    throw err;
  }
  try {
    await saveOwn(m.account, m.mesaj, "memento", m.conv);
  } catch (err) {
    // N-a intrat în chat: eliberăm semnul, ca încercarea următoare (o face QStash) să nu fie luată drept dublură.
    if (semn) await lasaSemnul(m, semn).catch(() => {});
    throw err;
  }
  // A ajuns în chat: abia acum iese din listă.
  if (pus && !pus.rep) await peRand(m.account, async () => scrieLista(m.account, (await lista(m.account)).filter((x) => x.id !== pus.id))).catch((err) => console.error("Memento, lista:", err));
  if (!s.sub) return "fără notificări";
  // Cerut de om, deci la orice oră și chiar dacă apelurile din proprie inițiativă sunt oprite. Dar sună doar cu Chogni pornit.
  // Mesajul e deja în chat; dacă apelul nu poate pleca (fără minute, fără acord, eroare), primește notificarea obișnuită.
  if (suna && s.on && !(await acordRetras(m.account).catch(() => true))) {
    const la = Date.now();
    const cum = await trimiteApel(m.account, s, motivApel(m.mesaj), m.conv, origin, true).catch(() => false as const);
    if (cum) {
      // Dacă a sunat ca un apel și nu l-a auzit, pe ecranul blocat n-ar rămâne nimic: peste trei minute (când sigur nu mai sună)
      // ne uităm dacă a răspuns. Celelalte căi lasă ele o notificare.
      if (cum === "voip" || cum === "fcm") await publishLater(`${origin}/api/fulger/memento`, { ...m, sunatLa: la }, 180).catch((err) => console.error("Apel cerut, verificarea:", err));
      return "sunat";
    }
  }
  const alive = await sendPush(s.sub, { title: "Fulger", body: m.mesaj.slice(0, 140), content: m.mesaj, at: Date.now(), conv: m.conv }, origin).catch((err) => {
    console.error("Memento push:", err);
    return true;
  });
  if (!alive) await saveChogni(m.account, { ...s, sub: null });
  return "trimis";
}

/**
 * Un singur trimis pentru fiecare memento, chiar dacă trezirea vine de două ori. Întoarce semnul lăsat, sau "" dacă altcineva l-a trimis deja.
 * Într-un singur pas (scrie doar dacă nu e deja acolo): copiile vin în aceeași secundă, deci „întâi citesc, apoi scriu” le lăsa pe toate.
 */
async function iaSemnul(m: Memento, fel = ""): Promise<string> {
  if (m.id) {
    // Ultimele trimise, după numărul lor: „mai sună-mă peste cinci minute”, cu aceleași cuvinte, trece.
    const semn = ` ${fel}${m.id}`;
    const r = await q(
      "INSERT INTO settings (account, key, value) VALUES (?, 'mementouri_trimise', ?) ON CONFLICT (account, key) DO UPDATE SET value = substr(excluded.value || settings.value, 1, 600) WHERE instr(settings.value || ' ', excluded.value || ' ') = 0 RETURNING key",
      [m.account, semn],
    );
    return r.length ? semn : "";
  }
  // Cele puse înainte să aibă număr: după oră și text. Două mementouri diferite la aceeași oră trec amândouă.
  const semn = `${m.at}|${desprece(m.mesaj).join(" ").slice(0, 200)}`;
  const r = await q(
    "INSERT INTO settings (account, key, value) VALUES (?, 'memento_trimis', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value WHERE ABS(CAST(settings.value AS INTEGER) - CAST(excluded.value AS INTEGER)) > 600000 OR (instr(settings.value, '|') > 0 AND substr(settings.value, instr(settings.value, '|')) <> substr(excluded.value, instr(excluded.value, '|'))) RETURNING value",
    [m.account, semn],
  );
  return r.length ? semn : "";
}
/** N-a putut pleca: încercarea următoare are voie. */
const lasaSemnul = (m: Memento, semn: string) =>
  m.id
    ? q("UPDATE settings SET value = replace(value || ' ', ? || ' ', ' ') WHERE account = ? AND key = 'mementouri_trimise'", [semn, m.account])
    : q("DELETE FROM settings WHERE account = ? AND key = 'memento_trimis' AND value = ?", [m.account, semn]);

/** La trei minute după apelul cerut: dacă n-a răspuns, primește notificarea obișnuită (mesajul e deja în chat). */
export async function dupaApel(m: Memento, sunatLa: number, origin: string): Promise<string> {
  const [r] = await q<{ n: number }>("SELECT COUNT(*) AS n FROM consum_ai WHERE cine = ? AND ce LIKE 'Apel vocal%' AND ts >= ?", [m.account, sunatLa]);
  if (Number(r?.n ?? 0)) return "a răspuns";
  // A apăsat „Mai târziu”: l-a văzut, îl sună din nou peste o oră.
  const [t] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'apel_amanat'", [m.account]).catch(() => []);
  if (Number(t?.value ?? 0) >= sunatLa) return "mai târziu";
  const s = await loadChogni(m.account);
  if (!s.sub) return "fără notificări";
  if ((await iaSemnul(m, "v").catch(() => null)) === "") return "dublură";
  await sendPush(s.sub, { title: (await limbaCont(m.account).catch(() => "ro")) === "en" ? "I called you" : "Te-am sunat", body: m.mesaj.slice(0, 140), content: m.mesaj, at: sunatLa, conv: m.conv }, origin).catch((err) => console.error("Memento push:", err));
  return "n-a răspuns";
}

/** Cu ce începe la telefon: mesajul, cel mult 160 de litere, tăiat la un cuvânt întreg. */
export function motivApel(mesaj: string): string {
  const t = mesaj.replace(/\s+/g, " ").trim();
  if (t.length <= 160) return t;
  const c = t.slice(0, 159);
  return `${c.slice(0, Math.max(80, c.lastIndexOf(" ")))}…`;
}

/** Când e „cand”, scris de model (ISO cu fus orar). Întoarce eroarea pe înțelesul modelului. */
export function cand(text: string, now = Date.now(), zile = MAX_MEMENTO_ZILE): number | string {
  const t = Date.parse(text);
  if (!Number.isFinite(t)) return "Ora nu e bună. Folosește ISO 8601 cu fus orar, ex. 2026-12-16T09:00:00+02:00.";
  if (t < now - 60_000) return "Ora asta a trecut deja. Întreabă omul când vrea.";
  if (t > now + zile * 86400_000) return `Pot pune mementouri doar pe cel mult ${zile} de zile înainte.`;
  return t;
}

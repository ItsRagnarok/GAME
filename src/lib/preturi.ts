// Prețuri de lansare pe site până pe 31 decembrie 2026 inclusiv (ora României): Fulger 25 lei, Fulger Pro 75 lei.
// Din 1 ianuarie 2027, singure: 99,99 lei și 249,99 lei. Cine s-a abonat înainte își păstrează prețul (Stripe ține prețul abonamentului).
// În App Store sunt de la început 99,99 lei și 249,99 lei, puse în App Store Connect (PRET_APP_STORE).

/** Clipa în care se termină prețurile de lansare. Aceeași dată e și în paginile statice (prezentare.html, en.html, blog/viu.js). */
export const LANSARE_PANA = Date.parse("2027-01-01T00:00:00+02:00");
export const lansare = (now = Date.now()) => now < LANSARE_PANA;
/** „lansare”: prețul până la LANSARE_PANA; „nou”: prețul de după. În bani. */
export const PRET = { fulger: { lansare: 2500, nou: 9999 }, pro: { lansare: 7500, nou: 24999 } } as const;
/** O sumă în bani, scrisă în lei: „25 lei”, „99,99 lei”. */
export const lei = (bani: number) => `${(bani / 100).toLocaleString("ro-RO")} lei`;
/** Prețurile din App Store (în bani), cum le-am pus în App Store Connect. */
export const PRET_APP_STORE = { fulger: 9999, pro: 24999 } as const;

/** Cum se oprește și ce e cu banii, după locul de unde și-a luat abonamentul. */
const OPRIRE = {
  "app-store":
    "Abonamentul din App Store se oprește oricând din Setările iPhone-ului › numele lui › Abonamente, iar accesul rămâne până la sfârșitul lunii plătite. Banii înapoi se cer la Apple (reportaproblem.apple.com).",
  site: "Abonamentul luat de pe site se oprește oricând din contul lui de pe fulger.app, la Setări › Abonament, iar accesul rămâne până la sfârșitul lunii plătite. Luna plătită nu se rambursează, în afară de cazurile prevăzute de lege: în primele 14 zile de la prima plată se poate retrage din contract din Setările de pe fulger.app, lângă Abonament, sau de pe fulger.app/retragere, și plătește doar zilele folosite.",
} as const;

/**
 * Prețurile, dacă întreabă omul. În aplicația de iPhone spune doar prețurile din App Store (regula Apple: acolo nu
 * pomenim alt preț și nu trimitem omul să plătească în altă parte). Peste tot în rest, prețurile de pe site.
 */
export function preturiText({ iphone = false, luat = null, publicata = false }: { iphone?: boolean; luat?: keyof typeof OPRIRE | null; publicata?: boolean } = {}) {
  const oprire = OPRIRE[luat ?? (iphone ? "app-store" : "site")];
  if (iphone)
    return `Prețuri (doar dacă te întreabă): omul e în aplicația pentru iPhone, unde abonamentul se ia prin App Store: Fulger 99,99 lei pe lună, Fulger Pro 249,99 lei pe lună. Vorbești doar despre prețurile astea: nu spui că ar fi alt preț în altă parte și nu trimiți omul să plătească altundeva. ${luat === "site" ? "El are deja abonament, luat de pe site. " : ""}${oprire}`;
  const pret = lansare()
    ? "Fulger 25 de lei pe lună, Fulger Pro 75 de lei pe lună, până pe 31 decembrie 2026. Din 1 ianuarie 2027 prețurile urcă: Fulger 99,99 lei pe lună, Fulger Pro 249,99 lei pe lună. Cine se abonează înainte își păstrează prețul cât timp rămâne abonat"
    : "Fulger 99,99 lei pe lună, Fulger Pro 249,99 lei pe lună. Cine s-a abonat înainte de 1 ianuarie 2027 își păstrează prețul cât timp rămâne abonat";
  return `Prețuri (doar dacă te întreabă), pe fulger.app, cu cardul: ${pret}. Nu inventezi alte prețuri sau reduceri. ${oprire} Aplicația pentru iPhone ${publicata ? "e în App Store" : "apare în curând în App Store; până atunci, pe iPhone Fulger merge din browser"}.`;
}

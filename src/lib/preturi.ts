// Prețurile pe site, aceleași ca în App Store: Fulger 99,99 lei, Fulger Pro 249,99 lei pe lună.
// Aceleași sume sunt scrise și în paginile statice (prezentare.html, en.html, llms.txt) și în blog.

/** Prețul de acum, în bani. */
export const PRET = { fulger: 9999, pro: 24999 } as const;
/** Prețul de lansare (în bani), vândut până pe 22 decembrie 2026: cine îl are în abonament îl păstrează. */
export const PRET_LANSARE = { fulger: 2500, pro: 7500 } as const;
/** O sumă în bani, scrisă în lei: „99,99 lei”. */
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
  return `Prețuri (doar dacă te întreabă), pe fulger.app, cu cardul: Fulger 99,99 lei pe lună, Fulger Pro 249,99 lei pe lună. Nu inventezi alte prețuri sau reduceri. ${oprire} Aplicația pentru iPhone ${publicata ? "e în App Store" : "apare în curând în App Store; până atunci, pe iPhone Fulger merge din browser"}.`;
}

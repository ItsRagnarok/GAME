// Limba aplicației (română sau engleză): cookie-ul fulger-limba, citit și în browser, și pe server.

export const LIMBA_COOKIE = "fulger-limba";
export type Limba = "ro" | "en";

export function limbaCookie(): Limba {
  if (typeof document === "undefined") return "ro";
  return /(?:^|;\s*)fulger-limba=en/.test(document.cookie) ? "en" : "ro";
}

/** Pune limba (cookie pe un an) și reîncarcă pagina, ca tot ecranul să fie în limba nouă. */
export function schimbaLimba(l: Limba, reincarca = true) {
  document.cookie = `${LIMBA_COOKIE}=${l}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  if (reincarca) location.reload();
}

/** Scriptul din <head>: ascunde pagina până o traducem, ca să nu clipească textul românesc. */
export const LIMBA_SCRIPT = `(function(){try{var m=/(?:^|;\\s*)fulger-limba=en/.test(document.cookie);var h=location.hostname,p=location.pathname;var app=/fulger/.test(h)||p.indexOf('/fulger')===0;if(!m||!app||/^\\/(fulger\\/)?admin/.test(p))return;var d=document.documentElement;d.lang='en';d.setAttribute('data-lb','en');var s=document.createElement('style');s.id='lb-ascuns';s.textContent='body{visibility:hidden!important}';d.appendChild(s);setTimeout(function(){var e=document.getElementById('lb-ascuns');if(e)e.remove()},2500)}catch(e){}})()`;

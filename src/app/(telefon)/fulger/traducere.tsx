"use client";

import { useEffect } from "react";

// Engleza în aplicație: când contul e pe engleză (cookie-ul fulger-limba=en), textele românești de pe ecran
// sunt schimbate pe loc cu cele din dictionar-en.ts. Mesajele din chat (translate="no") nu se ating.
// Ținem minte textul original al fiecărui nod, ca atunci când React schimbă un text să traducem iar din original.

const ATRIBUTE = ["placeholder", "aria-label", "title", "alt"];
const SARI = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "svg"]);

type Scris = { orig: string; pus: string };

export function Traducere() {
  useEffect(() => {
    const d = document.documentElement;
    if (d.getAttribute("data-lb") !== "en") return;
    let gata = false;
    let obs: MutationObserver | null = null;
    const arata = () => document.getElementById("lb-ascuns")?.remove();

    void import("./dictionar-en").then(({ EXACT, TIPARE }) => {
      if (gata) return;
      const exact = new Map(Object.entries(EXACT));
      const tipare = TIPARE.map(([re, r]) => [new RegExp(re, "u"), r] as const);
      const noduri = new WeakMap<Text, Scris>();
      const atribute = new WeakMap<Element, Map<string, Scris>>();

      // sumele cu bani, cum se scriu în engleză: „99,99 lei” → „99.99 lei”
      const sume = (s: string) => s.replace(/(\d),(\d\d) lei/g, "$1.$2 lei");
      const tr = (s: string): string | null => {
        const k = s.replace(/\s+/g, " ").trim();
        if (!k || !/\p{L}/u.test(k)) return null;
        const e = exact.get(k);
        if (e !== undefined) return e;
        for (const [re, r] of tipare) if (re.test(k)) return sume(k.replace(re, r));
        return /^\d+,\d\d lei$/.test(k) ? sume(k) : null;
      };
      const pastreazaSpatii = (orig: string, t: string) => (orig.match(/^\s*/)?.[0] ?? "") + t + (orig.match(/\s*$/)?.[0] ?? "");

      const original = (n: Text) => {
        const st = noduri.get(n);
        return st && n.data === st.pus ? st.orig : n.data;
      };
      const scrie = (n: Text, orig: string, val: string) => {
        noduri.set(n, { orig, pus: val });
        if (n.data !== val) n.data = val;
      };

      const oprit = (el: Element) => SARI.has(el.tagName) || !!el.closest('[translate="no"]');

      const atr = (el: Element) => {
        for (const a of ATRIBUTE) {
          const v = el.getAttribute(a);
          if (v == null) continue;
          let m = atribute.get(el);
          const st = m?.get(a);
          const orig = st && v === st.pus ? st.orig : v;
          const t = tr(orig);
          const val = t ?? orig;
          if (!m) atribute.set(el, (m = new Map()));
          m.set(a, { orig, pus: val });
          if (v !== val) el.setAttribute(a, val);
        }
      };

      // Ce n-a fost încă preluat de React (hidratat) nu se atinge: React ar vedea alt text decât cel de la server.
      // Îl ținem deoparte și îl traducem imediat ce React l-a preluat.
      const fibra = (n: Node) => Object.keys(n).some((k) => k.startsWith("__reactFiber$"));
      const asteapta = new Set<Element>();

      const element = (el: Element) => {
        if (oprit(el)) return;
        if (!fibra(el)) {
          // fără text și fără indicii proprii n-are ce traduce (ex. anunțătorul ascuns al lui Next, pe care React nu-l preia niciodată): nu ținem ecranul după el
          if (ATRIBUTE.some((a) => el.hasAttribute(a)) || Array.from(el.childNodes).some((c) => c.nodeType === 3 && /\p{L}/u.test((c as Text).data))) asteapta.add(el);
          return;
        }
        atr(el);
        // În căsuțele de scris traducem doar indiciul (placeholder), nu ce scrie omul.
        if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") return;
        const copii = el.childNodes;
        if (!copii.length) return;
        // Comentariile (React le pune între texte alăturate, la server) nu contează.
        let toateText = true;
        for (const c of copii) if (c.nodeType === 1) { toateText = false; break; }
        if (toateText) {
          const texte = Array.from(copii).filter((c) => c.nodeType === 3) as Text[];
          if (!texte.length) return;
          if (texte.length > 1 && texte.some((n) => !noduri.has(n) && !fibra(n))) return void asteapta.add(el);
          const orig = texte.map(original);
          const tot = orig.join("");
          const fortat = (el as HTMLElement).dataset?.en;
          const t = fortat ?? tr(tot);
          if (t == null) texte.forEach((n, i) => scrie(n, orig[i], orig[i]));
          else texte.forEach((n, i) => scrie(n, orig[i], i === 0 ? pastreazaSpatii(tot, t) : ""));
        } else {
          for (const c of copii) {
            if (c.nodeType !== 3) continue;
            const n = c as Text;
            if (!noduri.has(n) && !fibra(n)) {
              asteapta.add(el);
              continue;
            }
            const o = original(n);
            const t = tr(o);
            scrie(n, o, t == null ? o : pastreazaSpatii(o, t));
          }
        }
      };

      const tot = (radacina: Element) => {
        element(radacina);
        const w = document.createTreeWalker(radacina, NodeFilter.SHOW_ELEMENT, {
          acceptNode: (n) => (SARI.has((n as Element).tagName) || (n as Element).getAttribute("translate") === "no" ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
        });
        for (let n = w.nextNode(); n; n = w.nextNode()) element(n as Element);
      };

      let raf = 0;
      let start = 0;
      const reia = () => {
        raf = 0;
        const lista = [...asteapta];
        asteapta.clear();
        for (const el of lista) if (el.isConnected) element(el);
        if (!asteapta.size) return arata();
        if (performance.now() - start > 8000) return void (asteapta.clear(), arata());
        raf = requestAnimationFrame(reia);
      };
      const programeaza = () => {
        if (!asteapta.size) return arata();
        if (!raf) {
          start = performance.now();
          raf = requestAnimationFrame(reia);
        }
      };
      setTimeout(arata, 1500);

      tot(document.body);
      programeaza();
      obs = new MutationObserver((lista) => {
        const de = new Set<Element>();
        const adanc = new Set<Element>();
        for (const m of lista) {
          if (m.type === "characterData") {
            if (m.target.parentElement) de.add(m.target.parentElement);
          } else if (m.type === "attributes") de.add(m.target as Element);
          else {
            if (m.target.nodeType === 1) de.add(m.target as Element);
            m.addedNodes.forEach((n) => {
              if (n.nodeType === 1) adanc.add(n as Element);
              else if (n.parentElement) de.add(n.parentElement);
            });
          }
        }
        for (const el of adanc) if (el.isConnected && !oprit(el)) tot(el);
        for (const el of de) if (el.isConnected) element(el);
        if (asteapta.size) programeaza();
      });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTE });
    }, arata);

    return () => {
      gata = true;
      obs?.disconnect();
      arata();
    };
  }, []);
  return null;
}

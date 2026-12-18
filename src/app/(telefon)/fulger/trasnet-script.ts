// Partea intrării cu trăsnet care rulează înainte să se vadă pagina (pusă în layout). Vezi trasnet.ts.

export const FUM = "fulger-fum";

/** Rulează înainte să se vadă pagina: dacă venim dintr-o intrare cu trăsnet, chatul pornește în întuneric (fumul îl deschide). */
export const FUM_SCRIPT = `try{var f=sessionStorage.getItem("${FUM}");if(f){sessionStorage.removeItem("${FUM}");var p=location.pathname;if(Date.now()-f<9e5&&(p==="/chat"||p==="/fulger"||p==="/fulger/")){var d=document.documentElement;d.dataset.fum="1";setTimeout(function(){delete d.dataset.fum},5000)}}}catch(e){}`;

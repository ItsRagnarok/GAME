// Articolele blogului Fulger (sursa). Paginile din public/blog se fac cu: node scripts/blog.mjs.
// Corpul e HTML simplu; <div data-w="..."> sunt bucățile interactive.
export const ARTICOLE = [
  {
    slug: "chatgpt-in-romana",
    titlu: "ChatGPT în română: merge? Da. Dar uite ce nu-ți spune nimeni",
    descriere: "Cum folosești ChatGPT în limba română, de ce sună uneori a traducere și ce alternativă ai dacă vrei un AI care vorbește ca noi.",
    cuvant: "chatgpt romana",
    data: "2026-12-13T10:20",
    minute: 4,
    pescurt: "Merge. Îi scrii în română și îți răspunde în română, fără nicio setare. Doar că de multe ori sună ca un funcționar politicos care a învățat limba din manual. Dacă asta te deranjează, ai și variante făcute de la început pentru română.",
    corp: `
<h2>Cum îl folosești, pe bune</h2>
<p>Nu e nicio filozofie. Intri pe chatgpt.com sau iei aplicația oficială din magazin și îi scrii exact cum ai scrie pe WhatsApp. Fără „Hello”, fără setări de limbă. Dacă la un moment dat o ia pe engleză, îi zici „scrie-mi în română” și gata.</p>
<p>Un singur sfat: aplicația s-o iei pe cea oficială. În magazine sunt zeci de aplicații cu „GPT” în nume care n-au nicio legătură cu OpenAI.</p>

<h2>Site-urile cu „ChatGPT română” în titlu</h2>
<p>Caută pe Google și o să găsești o grămadă. Cele mai multe sunt intermediari: iau ce scrii, trimit mai departe la un model AI și îți afișează răspunsul, cu reclame pe margini. Pentru o întrebare rapidă, nicio problemă. Pentru acte, bani sau lucruri personale, aș sta departe de ceva unde nu știu cine e în spate.</p>

<h2>Unde se simte că nu e de-al nostru</h2>
<p>Româna lui e corectă. Problema e că e prea corectă. „Desigur! Iată câteva sugestii care te-ar putea ajuta.” Tu ai zis că te doare capul, nu ai cerut un raport.</p>
<div data-w="ton"></div>
<p>Mai e ceva: el nu vine niciodată la tine. Îi spui marți că ai interviu joi, iar joi seara tace. Nu e vina lui, așa e făcut: răspunde când îl întrebi.</p>

<h2>Și atunci ce alegi?</h2>
<p>Dacă vrei un instrument pe care îl deschizi de câteva ori pe săptămână pentru un text sau o întrebare, ChatGPT gratis e foarte ok.</p>
<p>Noi am făcut <a href="/">Fulger</a> pentru altceva: un AI cu care vorbești zilnic, care ține minte ce i-ai spus, te poate suna și îți scrie el primul când are ceva de zis. Și care vorbește românește ca un om, nu ca un ghid turistic.</p>
`,
  },
  {
    slug: "chat-gpt-gratis",
    titlu: "Chat GPT gratis: ce primești de fapt și unde te lovești de limite",
    descriere: "Varianta gratuită ChatGPT e mai generoasă decât crezi. Ce poți face pe ea, unde se oprește și când are sens să plătești.",
    cuvant: "chat gpt gratis",
    data: "2026-12-14T19:05",
    minute: 4,
    pescurt: "Da, există ChatGPT gratis, și chiar e bun: conversațiile text de zi cu zi sunt nelimitate. Pozele, vocea și fișierele au plafon, iar în unele țări pot apărea reclame. Plus costă 20 de dolari pe lună, cam 100 de lei.",
    corp: `
<h2>Ce primești fără să dai un leu</h2>
<p>Partea bună: pentru întrebări, mailuri, rețete, explicații și idei, varianta gratuită ține pasul fără probleme. OpenAI spune că discuțiile text obișnuite sunt nelimitate, cu niște protecții împotriva abuzurilor.</p>
<p>Ai și câteva poze, fișiere și discuții vocale pe zi. Câteva, nu nelimitate.</p>

<h2>Unde te oprește</h2>
<p>Te oprește când începi să-l folosești serios. Încarci al treilea document al zilei și primești mesajul că ai atins limita. Cele mai noi modele sunt, de obicei, pentru cei care plătesc. Iar în unele țări varianta gratuită poate avea reclame.</p>
<p>Și ceva ce nu apare în nicio listă de prețuri: totul pornește de la tine. Nu te sună, nu revine, nu te întreabă ce-ai făcut.</p>

<h2>Site-urile „gratis, fără cont”</h2>
<p>Ai grijă cu ele. Nu toate sunt rele, dar aproape niciunul nu e oficial. Cineva plătește serverele alea, iar dacă nu tu, atunci reclamele sau ce faci tu acolo.</p>

<h2>Cât costă când nu mai e gratis</h2>
<div data-w="preturi"></div>
<p class="nota">Prețuri la data scrierii. Pot să se schimbe, așa că verifică-le pe site-urile lor.</p>

<h2>Deci merită să plătești?</h2>
<p>Depinde cât de des îl folosești. Am făcut un calcul simplu, cu un mic calculator, în articolul <a href="/blog/ai-gratis-sau-platit">AI gratis sau AI plătit</a>. Spoiler: pentru cine îl deschide de două ori pe lună, nu merită.</p>
`,
  },
  {
    slug: "chat-inteligenta-artificiala",
    titlu: "Chat cu inteligență artificială, explicat pentru părinții noștri",
    descriere: "Ce e un chat cu inteligență artificială, cum ajunge să-ți răspundă și zece lucruri banale la care chiar te ajută. Fără termeni tehnici.",
    cuvant: "inteligenta artificiala chat",
    data: "2026-12-15T21:40",
    minute: 5,
    pescurt: "Îi scrii ca unui om și îți răspunde în câteva secunde. A învățat din foarte mult text cum se leagă cuvintele, așa că explică, scrie și dă idei. Uneori greșește cu mare siguranță, deci lucrurile importante le mai verifici o dată.",
    corp: `
<h2>Ce e, în două fraze</h2>
<p>E un program căruia îi scrii ca pe mesaje și care îți răspunde aproape pe loc. Poți să-l contrazici, să-i ceri „mai scurt”, „mai simplu” sau „altfel”, exact ca unui om.</p>
<div data-w="demo"></div>

<h2>Cum de știe atâtea?</h2>
<p>A „citit” o cantitate de text greu de imaginat: cărți, articole, discuții. Din tot textul ăla a învățat cum arată un răspuns bun. Nu caută răspunsul într-un sertar și nu dă de fiecare dată un Google. Îl compune pe loc, cuvânt după cuvânt.</p>
<p>De aici vine și partea care merită știută: când nu știe ceva, uneori nu zice „nu știu”. Inventează frumos. Cifrele, datele și sfaturile medicale le verifici.</p>

<h2>Zece lucruri banale la care te scapă de bătaie de cap</h2>
<ol>
<li>Mailul ăla către bancă pe care îl amâni de o săptămână.</li>
<li>Ce gătești din trei ouă, o ceapă și jumătate de dovlecel.</li>
<li>Ce scrie de fapt pe factura de curent.</li>
<li>Un CV care nu sună ca toate celelalte.</li>
<li>Un program de sală pentru cineva care n-a mai fost din liceu.</li>
<li>Un mesaj greu către un prieten, scris fără nervi.</li>
<li>Un cadou pentru socrul care „nu are nevoie de nimic”.</li>
<li>O traducere care să nu sune a dicționar.</li>
<li>Repetiție pentru un interviu, cu întrebări incomode.</li>
<li>Să-ți pui gândurile în ordine seara, când ai prea multe în cap.</li>
</ol>

<h2>Cum începi</h2>
<p>Cel mai prost mod e să stai să formulezi întrebarea perfectă. Scrie-i ce ai pe cap acum, cu greșeli cu tot. Dacă vrei unul care să-ți răspundă pe limba ta și să țină minte ce i-ai zis, <a href="/">încearcă Fulger</a>.</p>
`,
  },
  {
    slug: "ai-gratis-sau-platit",
    titlu: "AI gratis sau plătit? Fă calculul în 30 de secunde",
    descriere: "Cât ar trebui să dai pe lună pe inteligența artificială? Un calcul simplu cu timpul tău, trei tipuri de oameni și ce verifici înainte să plătești.",
    cuvant: "ai gratis",
    data: "2026-12-16T12:15",
    minute: 4,
    pescurt: "Cei mai mulți oameni n-au nevoie să dea mai mult de 100 de lei pe lună pe AI, iar mulți nici atât. Întrebarea bună nu e „cât costă”, ci „câte ore îmi scutește”. Dacă sunt măcar câteva pe lună, abonamentul se plătește singur.",
    corp: `
<h2>De ce nu e totul gratis</h2>
<p>Fiecare răspuns pe care îl primești e calculat atunci, pe niște calculatoare foarte scumpe care consumă mult curent. Deci un AI bun costă pe cineva la fiecare mesaj. Când nu plătești tu, plătesc limitele, reclamele sau datele tale. Nu e o tragedie, doar e bine să știi.</p>

<h2>Calculul cu ora ta</h2>
<p>Uită de prețuri pentru un minut. Gândește-te cât valorează o oră din timpul tău și câte ore pe lună ți-ar scuti un AI bun: un mail scris în două minute în loc de douăzeci, o factură înțeleasă, o seară în care nu mai stai pe gânduri.</p>
<div data-w="calc"></div>

<h2>În ce categorie ești</h2>
<p><strong>Îl folosești din când în când.</strong> Varianta gratuită a unui AI cunoscut îți ajunge. Nu da bani degeaba.</p>
<p><strong>Îl folosești zilnic</strong>, pentru mesaje, organizare și sfaturi. Aici contează să te țină minte și să vorbească natural, altfel îi explici aceleași lucruri în fiecare zi. Un buget de până la 100 de lei pe lună e rezonabil.</p>
<p><strong>Muncești cu el</strong>: texte lungi, analize, documente. Ia cel mai puternic model pe care ți-l permiți. 100–250 de lei pe lună.</p>

<h2>Patru întrebări înainte să-ți bagi cardul</h2>
<ol>
<li>Pot să mă opresc dintr-un clic, fără să sun pe nimeni?</li>
<li>Vorbește românește ca un om sau ca un traducător grăbit?</li>
<li>Mă ține minte de la o zi la alta?</li>
<li>Face ceva ce varianta gratuită nu face, sau doar „mai mult din același lucru”?</li>
</ol>
<p>Dacă la ultima răspunsul e „doar mai mult”, mai gândește-te. Noi am vrut ca la <a href="/">Fulger</a> răspunsul să fie altul, și am scris de ce în <a href="/blog/asistent-ai-personal">articolul despre asistentul AI</a>.</p>
`,
  },
  {
    slug: "asistent-ai-personal",
    titlu: "Asistent virtual sau asistent AI? O zi întreagă cu unul în buzunar",
    descriere: "Diferența dintre un asistent virtual și un asistent AI, o zi obișnuită cu unul alături și ce primești concret, lună de lună.",
    cuvant: "asistent ai",
    data: "2026-12-17T08:30",
    minute: 5,
    pescurt: "Un chat îți răspunde când îl întrebi. Un asistent AI te ține minte, îți amintește de lucruri, îți citește mailurile și revine singur când e ceva de spus. Asta e toată diferența, și e mare.",
    corp: `
<h2>Două lucruri diferite cu nume aproape la fel</h2>
<p>Când spui „asistent virtual”, cei mai mulți se gândesc la un om care îți răspunde la mailuri de la distanță, sau la vocea din telefon care îți pune alarma. Un asistent AI e la mijloc: îi vorbești normal, înțelege ce vrei și se ocupă, fără să-i explici totul de la zero în fiecare zi.</p>

<h2>O zi obișnuită</h2>
<div data-w="zi"></div>
<p>Nimic din ziua de mai sus nu e science-fiction. Sunt lucruri pe care Fulger le face deja.</p>

<h2>Ce face Fulger și un chat obișnuit nu</h2>
<p><strong>Te sună.</strong> Când n-ai chef să scrii, vorbești cu el ca la telefon, cu voce românească.</p>
<p><strong>Îți scrie primul.</strong> Revine la ce ați lăsat deschis, la o oră potrivită, nu la trei noaptea.</p>
<p><strong>Ține minte, și vezi ce ține minte.</strong> Tot ce știe despre tine stă la vedere, în nucleul memoriei.</p>
<p><strong>Vorbește ca tine.</strong> Prinde felul în care scrii și îți răspunde la fel.</p>
<p><strong>Mementouri adevărate, mail și calendar.</strong> „Amintește-mi mâine la 9” chiar înseamnă mâine la 9. Iar dacă vrei, se leagă de Gmail și Google Calendar.</p>

<h2>Cât costă și ce primești</h2>
<p>Fulger costă <span data-apoi="99,99 lei pe lună">25 de lei pe lună până pe 31 decembrie 2026 și 99,99 lei din 1 ianuarie 2027</span>, cu 10 minute de apeluri vocale pe lună. Pentru munca grea există Fulger Pro, cu 30 de minute de apeluri: <span data-apoi="249,99 lei pe lună">75 de lei, apoi 249,99 lei</span>. Dacă te-ai abonat până pe 31 decembrie, păstrezi prețul de atunci cât timp rămâi abonat. Te oprești oricând, dintr-un clic.</p>
<p>De ce aici? Pentru că plătești un asistent care te cunoaște, nu doar un chat mai rapid. Și pentru că e făcut aici, pentru cum vorbim noi. <a href="/">Încearcă-l</a> și zi-ne cum ți se pare.</p>
`,
  },
];

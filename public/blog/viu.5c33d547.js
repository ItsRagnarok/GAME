// Partea vie a blogului Fulger: bucățile interactive din articole, fulgerele din erou,
// scânteile după cursor și bara de citit. Se copiază în public/blog cu: node scripts/blog.mjs
(() => {
const TON = {"a":"Îmi pare rău să aud asta! Iată câteva sugestii care te-ar putea ajuta: 1. Ia o pauză. 2. Hidratează-te corespunzător. 3. Practică tehnici de respirație. Dacă durerea persistă, consultă un specialist.","b":"Lasă laptopul 10 minute, bea un pahar de apă și ieși puțin la aer. Ce te-a stors așa azi?"};
const DEMO = [{"q":"Ce gătesc din 3 ouă și o ceapă?","a":"Omletă cu ceapă călită, simplu. Călești ceapa până se rumenește puțin, torni ouăle bătute cu sare și piper, capac 3 minute. Dacă ai și o roșie, pune-o cubulețe. Ai pâine?"},{"q":"Scrie-i proprietarului că întârzii cu chiria","a":"Bună ziua, vă scriu ca să vă anunț din timp că luna asta chiria va intra pe 12, nu pe 5. Îmi cer scuze pentru întârziere și vă mulțumesc pentru înțelegere. O zi bună!"},{"q":"Ce înseamnă „sold” pe factură?","a":"Soldul e cât mai ai de plătit în total. Dacă ai restanțe de luna trecută, ele intră aici, peste factura nouă. Dacă e negativ, ai plătit în plus și ți se scade data viitoare."}];
const ZI = [{"ora":"08:30","cand":"Dimineața","t":"Memento","m":"Azi ai de plătit întreținerea, iar la 10 ai programare la dentist."},{"ora":"13:10","cand":"La prânz","t":"Mailuri","m":"Trei mailuri noi. Unul contează: curierul cere confirmarea adresei până diseară."},{"ora":"18:05","cand":"Pe drum","t":"Apel vocal","m":"Îl suni din mașină și vorbiți ca la telefon. 4 min 12 s."},{"ora":"21:30","cand":"Seara","t":"Îți scrie el","m":"Ai aflat ceva la interviu? Ziceai că te sună azi."}];
const CAUTA = [{"s":"gemini-in-romana","t":"Gemini în română: ce merge, ce e gratis și când alegi ChatGPT","c":"gemini in romana","d":"Gemini vorbește românește, dar nu peste tot la fel. Ce primești fără bani, cât costă abonamentele în lei și în ce situații e mai potrivit altceva.","p":"Da, Gemini merge în română, pe site și în aplicația de telefon, și îl poți folosi fără să plătești. Pe telefon, în română nu răspunde la „Hey Google” și nu face toate acțiunile. Abonamentele încep de la 26,99 lei pe lună. E bun mai ales dacă trăiești oricum în Gmail, Documente și Android.","x":"Cum îl pui pe română. De cele mai multe ori n-ai ce să pui. Intri pe gemini.google.com cu contul tău Google și îi scrii românește. Meniurile iau limba browserului sau a telefonului, iar răspunsul vine în limba în care ai scris tu. Dacă îți răspunde în engleză, scrie-i „răspunde-mi în română”. Dacă butoanele sunt în engleză, schimbi limba din setările browserului sau ale telefonului, nu din Gemini. Ce merge și ce nu, în română. Ce vrei să faci În română? Să-i scrii, pe site sau în aplicație Da Să-i zici „Hey Google” din cealaltă cameră Nu Să-i ceri acțiuni pe telefon Doar o parte Să vorbești cu el prin voce, în Gemini Live Google nu publică o listă de limbi; încearcă pe telefonul tău Să-l folosești pe boxele Google din casă Nu, româna nu e pe listă Rândurile cu „nu” vin din paginile de ajutor Google, nu din impresii. Se mai schimbă, așa că am pus sursele la final. Ce primești fără bani și cât costă restul. Plan Pe lună Pe scurt Fără abonament 0 lei Chat, imagini, Deep Research și Gemini Live, cu limită de folosire Google AI Plus 26,99 lei De două ori mai mult decât fără abonament Google AI Pro 109,99 lei De patru ori mai mult Google AI Ultra de la 499,99 lei Pentru cine lucrează cu el toată ziua Google nu spune câte mesaje ai voie. Limita ține de cât de greu e ce îi ceri și se reface la cinci ore, până atingi și o limită pe săptămână. La întrebări obișnuite s-ar putea să n-o simți. La poze multe și la documente lungi, da. Ești student? În septembrie, Google a anunțat 12 luni de AI Plus fără cost pentru studenții din România. În anunț n-am găsit până când te poți înscrie, așa că verifică pe pagina lor înainte să te bazezi pe asta. Gemini sau ChatGPT: care e mai bun?. Depinde ce faci cu el. Amândouă știu română și amândouă au variantă fără bani. Gemini , dacă ai totul la Google: mailul, documentele, telefonul cu Android. Acolo se leagă cel mai firesc. ChatGPT , dacă vrei un chat separat, în care îți ții conversațiile și proiectele. Cum se descurcă cu româna am scris aici , iar ce primești fără să plătești, aici . Ai un mod simplu să afli singur. Ia trei lucruri pe care chiar le ai de făcut săptămâna asta: un mail de scris, o factură de înțeles, o rețetă din ce e în frigider. Dă-le la amândoi, cu aceleași cuvinte. Îl păstrezi pe cel ale cărui răspunsuri le poți folosi fără să le rescrii. Înainte să-i dai documente. Google scrie clar că o parte din conversații sunt citite de oameni, ca să îmbunătățească serviciul, iar acelea pot fi păstrate până la trei ani. Istoricul se șterge singur după 18 luni, dacă nu schimbi tu. Ce poți face, în două minute: din setările de activitate alegi o perioadă mai scurtă sau oprești istoricul, iar pentru ceva delicat folosești conversația temporară. Și, orice AI ai folosi, taie din poză CNP-ul și contul din bancă. Unde intrăm noi în poveste. Gemini e un chat foarte capabil: îl deschizi, îl întrebi, îl închizi. Fulger l-am făcut pentru partea cealaltă, când ai nevoie ca cineva să țină minte și să te caute el. Îi spui „în fiecare zi la opt, amintește-mi pastila” și îți scrie la opt. Îl suni și vorbiți românește. Îi dictezi un mail și pleacă după ce apeși tu Trimite. Ce nu face Fulger: nu desenează imagini și nu îți umblă prin setările telefonului. Dacă de asta ai nevoie, Gemini e alegerea potrivită. Dacă nu ești sigur ce cauți, articolul despre asistenți te ajută să alegi. Surse, citite pe 26 decembrie 2026: Google, limbile aplicației Gemini , limbile Gemini pe web , abonamente și prețuri , limitele de folosire , confidențialitatea în Gemini , limbile boxelor Google , oferta pentru studenți .","z":"26 decembrie 2026","m":5},{"s":"mesaj-out-of-office","t":"Mesaj out of office: 6 modele în română și engleză, plus cum îl pui","c":"mesaj out of office","d":"Modele gata de copiat pentru concediu, sărbători și absențe lungi. Și pașii pentru Outlook, Gmail și iCloud, cu numele butoanelor în română.","p":"Un mesaj out of office bun spune trei lucruri: până când lipsești, cine te înlocuiește și când răspunzi. Atât. Mai jos ai șase modele de copiat, trei minute de pași pentru Outlook și Gmail și două greșeli pe care le plătești când te întorci.","x":"Ce trebuie să scrie în el. Perioada , cu date. „Săptămâna viitoare” nu ajută pe nimeni care citește lunea. Cine rezolvă în locul tău , cu un nume și o adresă. Întreabă-l înainte, nu după. Când răspunzi. Dacă te întorci luni cu două sute de mailuri, scrie miercuri. Nu trebuie să spui unde pleci. „Sunt la mare două săptămâni” e simpatic pentru colegi și prea mult pentru un necunoscut care îți știe adresa. Șase modele de copiat. Schimbă ce e între paranteze drepte și ești gata. Cum îl pui în Outlook. Outlook nou și Outlook pe web. Deschizi setările: în Outlook nou din Vizualizare , apoi Vizualizați setările ; pe web, din rotița de sus. Mergi la Conturi (pe web scrie Cont ), apoi Răspunsuri automate . Pornești comutatorul și bifezi Trimiteți răspunsuri numai într-un anumit interval de timp . Pui data de început și de sfârșit. Lipești mesajul și apeși Salvați . Outlook clasic, pe Windows. Fișier , apoi Răspunsuri automate . Alegi Se trimit răspunsuri automate și intervalul. Scrii mesajul în fila În Organizație , pentru colegi, și în În afara organizației , pentru restul lumii. Pot fi diferite, și e bine să fie. Nu vezi butonul „Răspunsuri automate”? De obicei înseamnă că adresa ta e Gmail, Yahoo sau alt cont adăugat în Outlook. Microsoft scrie că la acestea funcția nu merge. Pune răspunsul direct din Gmail, ca mai jos. Cum îl pui în Gmail. De unde Pașii Calculator Setări, Vezi toate setările, fila Generale, jos la Răspuns automat Android Aplicația Gmail, Meniu, Setări, contul tău, Răspuns automat iPhone Aplicația Gmail, Meniu, Setări, Răspuns automat (la „Scrie și răspunde”) Pornește la ora 00:00 în prima zi și se oprește singur la 23:59 în ultima. Un om primește răspunsul de obicei o dată, iar dacă îți scrie din nou după patru zile, îl primește iar. La spam și la listele de abonați nu răspunde. Și în Mail, de la Apple. Dacă ai adresă iCloud, îl pui din browser, pe icloud.com/mail: butonul de configurări de deasupra listei de căsuțe, apoi Răspuns automat . Cine îți scrie de mai multe ori primește cel mult un răspuns pe zi. Două greșeli care se simt la întoarcere. Îl lași fără dată de sfârșit. Te întorci, răspunzi la mailuri, iar clientul primește în continuare „sunt în concediu”. Pune mereu intervalul. Răspunzi automat la toată lumea. În Outlook, mesajul pentru cei din afara firmei ajunge și la reclame, și la spam, adică le confirmi că adresa e vie. Dacă poți, bifează Trimiteți răspunsuri numai persoanelor de contact . Dacă vrei să-l scrie altcineva. Îi zici lui Fulger cum îți vine: „plec pe 27, mă întorc pe 7, mă ține locul Ana, fă-l și în engleză”. Îți dă textul gata, tu îl copiezi în Outlook sau în Gmail. Răspunsul automat nu îl poate porni el în locul tău, pentru asta ai pașii de mai sus. Cât ești plecat, îl poți întreba dacă a venit ceva important pe mail, fără să mai deschizi căsuța. Iar pentru celelalte mailuri, cele pe care le scrii tu, avem șase modele de email formal . Surse, citite pe 26 decembrie 2026: Microsoft, răspunsuri automate în Outlook , Google, răspuns automat în Gmail , Apple, răspuns automat în iCloud Mail .","z":"26 decembrie 2026","m":5},{"s":"siri-in-romana","t":"Siri în română: există? Ce merge și ce nu, la final de 2026","c":"siri in romana","d":"Nu, Siri încă nu vorbește românește. Dar iPhone-ul tău știe mai multă română decât crezi. Ce funcționează azi, ce nu și cu cine poți vorbi în limba ta.","p":"Nu. La 24 decembrie 2026, româna nu e pe lista Apple de limbi pentru Siri, nici în varianta veche, nici în cea nouă. Dictarea și tastatura merg însă în română. Dacă vrei să vorbești cu un asistent pe limba ta, ai alte variante, le găsești mai jos.","x":"Ce scrie pe lista Apple. Apple are o pagină unde trece fiecare funcție și fiecare limbă. Ne-am uitat pe ea azi. La Siri, România nu apare. Iar varianta nouă, Siri AI, are două piedici: nu e disponibilă pe iPhone în Uniunea Europeană și nici nu are româna printre limbi. La începutul anului s-a tot scris că Siri vine în română în 2026. Anul se termină și pe listă tot nu e. Dacă apare, schimbăm articolul. Până atunci, nu te baza pe titluri cu „în curând”. Ce știe totuși iPhone-ul în română. Dictarea. Apeși pe microfonul de la tastatură și vorbești, iar el scrie. Merge în Mesaje, WhatsApp, Notițe, oriunde poți scrie. Căutarea cu vocea în Safari. Tastatura , cu corectare și sugestii de cuvinte. Textul din poze. Faci poză la o hârtie și poți copia ce scrie pe ea. Dacă dictarea îți scrie prostii, de obicei e setată pe altă limbă. Verifici în Configurări, la General, apoi Tastatură: româna trebuie să fie adăugată, iar dictarea pornită. Pe cine poți întreba în română. Asistent În română? De știut Siri Nu Îl poți ține pe engleză pentru alarme, cronometru și apeluri. Gemini, pe telefon Da, cu limite Google scrie că în română nu merge „Hey Google” și nici unele acțiuni. Detalii . Alexa Nu Româna nu e printre limbile din documentația Amazon. Fulger Da Vorbiți în scris sau la telefon. Nu comandă lumina și nu deschide aplicații. Atenție la boxele „cu Alexa în limba română” din magazinele online. Titlul e pus de vânzător, nu de Amazon. Înainte să dai banii, uită-te pe lista de limbi a producătorului. Ce vrei să faci, de fapt?. De ce durează atât. Un asistent vocal are de învățat două lucruri: să te audă corect și să-ți răspundă firesc. Româna are accente, cuvinte prescurtate, „mă” și „bă”, nume de străzi și de oameni. Apple nu a spus de ce lipsește. Nu ține doar de câți suntem: Siri știe daneza și norvegiana, limbi vorbite de mult mai puțini oameni decât româna. Cum e să vorbești cu unul care știe română. Noi am făcut Fulger pentru limba asta de la început. Îl suni și vorbiți ca la telefon, cu voce, sau îi trimiți un mesaj vocal și îți răspunde. Îi spui „amintește-mi mâine la nouă de RCA” și îți amintește. Dacă îi dai voie, te sună și el. Ce nu face: nu îți aprinde becul, nu îți pornește muzica și nu umblă prin setările telefonului. Pentru astea rămâi la Siri sau la Google, pe engleză. Pentru vorbit, organizat și scris în română, îl ai pe el, de pe fulger.app, din orice browser. Vrei să vezi întâi diferența dintre un chat și un asistent? Am scris despre ea în articolul ăsta . Surse, citite pe 24 decembrie 2026: Apple, disponibilitatea funcțiilor iOS , Google, limbile aplicației Gemini , Amazon, limbile Alexa .","z":"24 decembrie 2026","m":5},{"s":"email-formal","t":"Email formal în română: structura, formulele și 6 modele de copiat","c":"email formal","d":"Cum începi, cum închei și ce pui la mijloc. Plus șase modele gata de copiat: cerere, reclamație, concediu, demisie, amânare și mulțumire după interviu.","p":"Un email formal are cinci părți: subiect clar, salut, ce vrei în prima frază, detaliile pe scurt și o încheiere cu numele tău. Dacă omul înțelege din primele două rânduri ce ai nevoie și până când, e bun. Restul sunt modele, le ai mai jos.","x":"Structura, în cinci rânduri. Subiectul spune despre ce e vorba: „Factura din noiembrie, suma greșită”, nu „Întrebare” și nu gol. Salutul , cu numele dacă îl știi. Ce vrei , din prima frază. Povestea vine după. Detaliile de care are nevoie ca să te ajute: număr de contract, dată, sumă. Dacă sunt mai multe, pune-le pe rânduri separate. Încheierea , numele întreg și un telefon. Cum începi. Situația Scrii Știi numele Stimată doamnă Ionescu, / Stimate domnule Popa, Nu știi cine citește Bună ziua, Un profesor Bună ziua, domnule profesor, V-ați mai scris, dar nu sunteți apropiați Bună ziua, Andrei, Un detaliu care se greșește des: dacă după salut pui virgulă, rândul următor începe cu literă mică. Cu literă mare începe doar dacă ai pus semnul exclamării. Cum închei. „Cu stimă” și „Cu respect” merg oriunde. „O zi bună” e mai cald și e în regulă cu oameni cu care ai mai vorbit. „Vă mulțumesc anticipat” poate suna a presiune, așa că mai bine „Vă mulțumesc pentru ajutor”. După încheiere pui virgulă, apoi numele pe rândul următor. Același mesaj, înainte și după. Șase modele de copiat. Schimbă ce e între paranteze drepte și trimite. Le-am ținut scurte intenționat: un email lung se citește mâine. La demisie: Codul muncii (art. 81) cere o notificare scrisă și spune că nu ești obligat să dai un motiv. Preavizul e cel din contractul tău, cel mult 20 de zile lucrătoare pentru funcțiile de execuție și cel mult 45 pentru cele de conducere. Întreabă la resurse umane dacă o acceptă pe email sau o vor semnată, și cere confirmarea că au înregistrat-o. Articolul ăsta nu ține loc de sfatul unui avocat. Cinci lucruri de verificat înainte să trimiți. Ai scris numele omului corect? Se înțelege din primele două rânduri ce vrei? Ai pus o dată clară, nu „cât mai repede”? Ai atașat fișierul despre care vorbești? Dacă l-ai scris nervos, l-ai recitit după zece minute? Dacă n-ai chef să-l scrii tu. Îi spui lui Fulger așa cum îți vine: „zi-i ferm, dar frumos, că e a treia amânare”. El scrie mailul și ți-l arată într-un card, cu destinatarul, subiectul și textul. Îl citești, schimbi ce vrei și apeși Trimite. Fără să apeși tu, nu pleacă nimic. Merge cu Gmail și cu mailul de firmă, dacă ți le legi din Conexiuni. Pleci în concediu? Ai și modele de mesaj out of office . Iar dacă te întrebi ce altceva poate face un asistent într-o zi obișnuită, am scris aici .","z":"24 decembrie 2026","m":6},{"s":"asistent-ai-personal","t":"Asistent virtual sau asistent AI? O zi întreagă cu unul în buzunar","c":"asistent ai","d":"Diferența dintre un asistent virtual și un asistent AI, o zi obișnuită cu unul alături și ce primești concret, lună de lună.","p":"Un chat îți răspunde când îl întrebi. Un asistent AI te ține minte, îți amintește de lucruri, îți citește mailurile și revine singur când e ceva de spus. Asta e toată diferența, și e mare.","x":"Două lucruri diferite cu nume aproape la fel. Când spui „asistent virtual”, cei mai mulți se gândesc la un om care îți răspunde la mailuri de la distanță, sau la vocea din telefon care îți pune alarma. Un asistent AI e la mijloc: îi vorbești normal, înțelege ce vrei și se ocupă, fără să-i explici totul de la zero în fiecare zi. O zi obișnuită. Nimic din ziua de mai sus nu e science-fiction. Sunt lucruri pe care Fulger le face deja. Ce face Fulger și un chat obișnuit nu. Te sună. Când n-ai chef să scrii, vorbești cu el ca la telefon, cu voce românească. Îți scrie primul. Revine la ce ați lăsat deschis, la o oră potrivită, nu la trei noaptea. Ține minte, și vezi ce ține minte. Tot ce știe despre tine stă la vedere, în nucleul memoriei. Vorbește ca tine. Prinde felul în care scrii și îți răspunde la fel. Mementouri adevărate, mail și calendar. „Amintește-mi mâine la 9” chiar înseamnă mâine la 9. Iar dacă vrei, se leagă de Gmail și Google Calendar. Cât costă și ce primești. Fulger costă 99,99 lei pe lună, cu 10 minute de apeluri vocale pe lună. Pentru munca grea există Fulger Pro, cu 30 de minute de apeluri: 249,99 lei pe lună. Te oprești oricând, dintr-un clic. De ce aici? Pentru că plătești un asistent care te cunoaște, nu doar un chat mai rapid. Și pentru că e făcut aici, pentru cum vorbim noi. Încearcă-l și zi-ne cum ți se pare.","z":"17 decembrie 2026","m":5},{"s":"ai-gratis-sau-platit","t":"AI gratis sau plătit? Fă calculul în 30 de secunde","c":"ai gratis","d":"Cât ar trebui să dai pe lună pe inteligența artificială? Un calcul simplu cu timpul tău, trei tipuri de oameni și ce verifici înainte să plătești.","p":"Cei mai mulți oameni n-au nevoie să dea mai mult de 100 de lei pe lună pe AI, iar mulți nici atât. Întrebarea bună nu e „cât costă”, ci „câte ore îmi scutește”. Dacă sunt măcar câteva pe lună, abonamentul se plătește singur.","x":"De ce nu e totul gratis. Fiecare răspuns pe care îl primești e calculat atunci, pe niște calculatoare foarte scumpe care consumă mult curent. Deci un AI bun costă pe cineva la fiecare mesaj. Când nu plătești tu, plătesc limitele, reclamele sau datele tale. Nu e o tragedie, doar e bine să știi. Calculul cu ora ta. Uită de prețuri pentru un minut. Gândește-te cât valorează o oră din timpul tău și câte ore pe lună ți-ar scuti un AI bun: un mail scris în două minute în loc de douăzeci, o factură înțeleasă, o seară în care nu mai stai pe gânduri. În ce categorie ești. Îl folosești din când în când. Varianta gratuită a unui AI cunoscut îți ajunge. Nu da bani degeaba. Îl folosești zilnic , pentru mesaje, organizare și sfaturi. Aici contează să te țină minte și să vorbească natural, altfel îi explici aceleași lucruri în fiecare zi. Un buget de până la 100 de lei pe lună e rezonabil. Muncești cu el : texte lungi, analize, documente. Ia cel mai puternic model pe care ți-l permiți. 100–250 de lei pe lună. Patru întrebări înainte să-ți bagi cardul. Pot să mă opresc dintr-un clic, fără să sun pe nimeni? Vorbește românește ca un om sau ca un traducător grăbit? Mă ține minte de la o zi la alta? Face ceva ce varianta gratuită nu face, sau doar „mai mult din același lucru”? Dacă la ultima răspunsul e „doar mai mult”, mai gândește-te. Noi am vrut ca la Fulger răspunsul să fie altul, și am scris de ce în articolul despre asistentul AI .","z":"16 decembrie 2026","m":4},{"s":"chat-inteligenta-artificiala","t":"Chat cu inteligență artificială, explicat pentru părinții noștri","c":"inteligenta artificiala chat","d":"Ce e un chat cu inteligență artificială, cum ajunge să-ți răspundă și zece lucruri banale la care chiar te ajută. Fără termeni tehnici.","p":"Îi scrii ca unui om și îți răspunde în câteva secunde. A învățat din foarte mult text cum se leagă cuvintele, așa că explică, scrie și dă idei. Uneori greșește cu mare siguranță, deci lucrurile importante le mai verifici o dată.","x":"Ce e, în două fraze. E un program căruia îi scrii ca pe mesaje și care îți răspunde aproape pe loc. Poți să-l contrazici, să-i ceri „mai scurt”, „mai simplu” sau „altfel”, exact ca unui om. Cum de știe atâtea?. A „citit” o cantitate de text greu de imaginat: cărți, articole, discuții. Din tot textul ăla a învățat cum arată un răspuns bun. Nu caută răspunsul într-un sertar și nu dă de fiecare dată un Google. Îl compune pe loc, cuvânt după cuvânt. De aici vine și partea care merită știută: când nu știe ceva, uneori nu zice „nu știu”. Inventează frumos. Cifrele, datele și sfaturile medicale le verifici. Zece lucruri banale la care te scapă de bătaie de cap. Mailul ăla către bancă pe care îl amâni de o săptămână. Ce gătești din trei ouă, o ceapă și jumătate de dovlecel. Ce scrie de fapt pe factura de curent. Un CV care nu sună ca toate celelalte. Un program de sală pentru cineva care n-a mai fost din liceu. Un mesaj greu către un prieten, scris fără nervi. Un cadou pentru socrul care „nu are nevoie de nimic”. O traducere care să nu sune a dicționar. Repetiție pentru un interviu, cu întrebări incomode. Să-ți pui gândurile în ordine seara, când ai prea multe în cap. Cum începi. Cel mai prost mod e să stai să formulezi întrebarea perfectă. Scrie-i ce ai pe cap acum, cu greșeli cu tot. Dacă vrei unul care să-ți răspundă pe limba ta și să țină minte ce i-ai zis, încearcă Fulger .","z":"15 decembrie 2026","m":5},{"s":"chat-gpt-gratis","t":"Chat GPT gratis: ce primești de fapt și unde te lovești de limite","c":"chat gpt gratis","d":"Varianta gratuită ChatGPT e mai generoasă decât crezi. Ce poți face pe ea, unde se oprește și când are sens să plătești.","p":"Da, există ChatGPT gratis, și chiar e bun: conversațiile text de zi cu zi sunt nelimitate. Pozele, vocea și fișierele au plafon, iar în unele țări pot apărea reclame. Plus costă 20 de dolari pe lună, cam 100 de lei.","x":"Ce primești fără să dai un leu. Partea bună: pentru întrebări, mailuri, rețete, explicații și idei, varianta gratuită ține pasul fără probleme. OpenAI spune că discuțiile text obișnuite sunt nelimitate, cu niște protecții împotriva abuzurilor. Ai și câteva poze, fișiere și discuții vocale pe zi. Câteva, nu nelimitate. Unde te oprește. Te oprește când începi să-l folosești serios. Încarci al treilea document al zilei și primești mesajul că ai atins limita. Cele mai noi modele sunt, de obicei, pentru cei care plătesc. Iar în unele țări varianta gratuită poate avea reclame. Și ceva ce nu apare în nicio listă de prețuri: totul pornește de la tine. Nu te sună, nu revine, nu te întreabă ce-ai făcut. Site-urile „gratis, fără cont”. Ai grijă cu ele. Nu toate sunt rele, dar aproape niciunul nu e oficial. Cineva plătește serverele alea, iar dacă nu tu, atunci reclamele sau ce faci tu acolo. Cât costă când nu mai e gratis. Prețuri la data scrierii. Pot să se schimbe, așa că verifică-le pe site-urile lor. Deci merită să plătești?. Depinde cât de des îl folosești. Am făcut un calcul simplu, cu un mic calculator, în articolul AI gratis sau AI plătit . Spoiler: pentru cine îl deschide de două ori pe lună, nu merită.","z":"14 decembrie 2026","m":4},{"s":"chatgpt-in-romana","t":"ChatGPT în română: merge? Da. Dar uite ce nu-ți spune nimeni","c":"chatgpt romana","d":"Cum folosești ChatGPT în limba română, de ce sună uneori a traducere și ce alternativă ai dacă vrei un AI care vorbește ca noi.","p":"Merge. Îi scrii în română și îți răspunde în română, fără nicio setare. Doar că de multe ori sună ca un funcționar politicos care a învățat limba din manual. Dacă asta te deranjează, ai și variante făcute de la început pentru română.","x":"Cum îl folosești, pe bune. Nu e nicio filozofie. Intri pe chatgpt.com sau iei aplicația oficială din magazin și îi scrii exact cum ai scrie pe WhatsApp. Fără „Hello”, fără setări de limbă. Dacă la un moment dat o ia pe engleză, îi zici „scrie-mi în română” și gata. Un singur sfat: aplicația s-o iei pe cea oficială. În magazine sunt zeci de aplicații cu „GPT” în nume care n-au nicio legătură cu OpenAI. Site-urile cu „ChatGPT română” în titlu. Caută pe Google și o să găsești o grămadă. Cele mai multe sunt intermediari: iau ce scrii, trimit mai departe la un model AI și îți afișează răspunsul, cu reclame pe margini. Pentru o întrebare rapidă, nicio problemă. Pentru acte, bani sau lucruri personale, aș sta departe de ceva unde nu știu cine e în spate. Unde se simte că nu e de-al nostru. Româna lui e corectă. Problema e că e prea corectă. „Desigur! Iată câteva sugestii care te-ar putea ajuta.” Tu ai zis că te doare capul, nu ai cerut un raport. Mai e ceva: el nu vine niciodată la tine. Îi spui marți că ai interviu joi, iar joi seara tace. Nu e vina lui, așa e făcut: răspunde când îl întrebi. Și atunci ce alegi?. Dacă vrei un instrument pe care îl deschizi de câteva ori pe săptămână pentru un text sau o întrebare, ChatGPT gratis e foarte ok. Noi am făcut Fulger pentru altceva: un AI cu care vorbești zilnic, care ține minte ce i-ai spus, te poate suna și îți scrie el primul când are ceva de zis. Și care vorbește românește ca un om, nu ca un ghid turistic.","z":"13 decembrie 2026","m":4}];
const MAILTON = {"a":"salut, iar nu mi-a venit factura si dupa ma taxati cu penalizari!! rezolvati odata ca m-am saturat","b":"Bună ziua,\n\nnu am primit factura pe luna noiembrie pentru contractul 48213 și văd că mi s-au calculat penalizări.\n\nVă rog să-mi trimiteți factura și să anulați penalizările până vineri, 8 ianuarie.\n\nVă mulțumesc,\nAna Marin\n07xx xxx xxx"};
const VOCE = ["Dictarea de pe tastatură. Pe iPhone și pe Android merge în română: apeși pe microfon și vorbești. Spui și „virgulă” sau „punct” unde ai nevoie.","Siri sau asistentul Google, pe engleză: „Set an alarm for seven”. Sunt câteva comenzi scurte, le înveți într-o zi.","Un memento, în română. Lui Fulger îi scrii sau îi spui „amintește-mi joi la zece să sun la service” și îți scrie joi la zece.","Aici ai nevoie de un asistent care ascultă și răspunde în română. Pe Fulger îl suni ca pe un om. Poți încerca și Gemini, cu limitele din tabel.","Google sau Siri, pe engleză, plus becuri care se leagă la ele. Fulger nu face asta."];
const $ = (i) => document.getElementById(i);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const BOLT = "M13 2 4 14h7l-1 8 9-12h-7z";

// Prețurile pe lună, ca în src/lib/preturi.ts.
const P = { fulger: 99.99, pro: 249.99 };
/** „99,99”. */
const scris = (n) => String(n).replace(".", ",");

// Aceeași întrebare: un AI obișnuit și Fulger.
const boltIc = (n) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="#C6FF4A" aria-hidden="true"><path d="${BOLT}"/></svg>`;
if ($("t-out")) {
  const set = (k) => {
    $("t-out").textContent = TON[k]; $("t-out").classList.toggle("fu", k === "b");
    $("t-cine").innerHTML = k === "b" ? `${boltIc(14)} Fulger îți răspunde așa` : "Un AI obișnuit îți răspunde așa"; $("t-cine").classList.toggle("fu", k === "b");
    $("t-a").setAttribute("aria-pressed", String(k === "a")); $("t-b").setAttribute("aria-pressed", String(k === "b"));
  };
  $("t-a").onclick = () => set("a"); $("t-b").onclick = () => set("b");
}

// Același mail, înainte și după; modelele de copiat.
if ($("m-out")) {
  const set = (k) => { $("m-out").textContent = MAILTON[k]; $("m-a").setAttribute("aria-pressed", String(k === "a")); $("m-b").setAttribute("aria-pressed", String(k === "b")); };
  $("m-a").onclick = () => set("a"); $("m-b").onclick = () => set("b");
}
document.querySelectorAll("[data-copiaza]").forEach((b) => (b.onclick = async () => {
  const t = b.parentElement.querySelector(".mt");
  try { await navigator.clipboard.writeText(t.textContent); b.textContent = "Copiat"; }
  catch { const r = document.createRange(); r.selectNodeContents(t); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Text selectat, copiază-l"; }
  setTimeout(() => (b.textContent = "Copiază textul"), 2200);
}));

// Ce vrei să faci cu vocea.
if ($("v-out")) document.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { document.querySelectorAll("[data-v]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); $("v-out").textContent = VOCE[+b.dataset.v]; }));

// Întrebări de încercat, cu răspunsul scris pe loc.
if ($("d-out")) {
  let gen = 0;
  document.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => {
    const d = DEMO[+b.dataset.d], g = ++gen;
    $("d-out").innerHTML = `<div class="msg me">${esc(d.q)}</div><div class="msg" id="d-a"></div>`;
    if (calm) return void ($("d-a").textContent = d.a);
    let i = 0; const pas = () => { if (g !== gen || !$("d-a")) return; i += 2; $("d-a").textContent = d.a.slice(0, i); if (i < d.a.length) setTimeout(pas, 18); };
    setTimeout(pas, 350);
  }));
}

// Calculatorul: merită sau nu, cu Fulger sau Fulger Pro.
if ($("c-r")) {
  let plan = P.fulger, afis = 0, tinta = 0, anim = 0;
  const numar = () => { afis += (tinta - afis) * (calm ? 1 : .22); if (Math.abs(tinta - afis) < .5) afis = tinta; const n = Math.round(afis); $("c-num").textContent = (n > 0 ? "+" : n ? "−" : "") + Math.abs(n) + " lei pe lună"; if (afis !== tinta) anim = requestAnimationFrame(numar); };
  const f = () => {
    const h = +$("c-h").value, v = +$("c-v").value, castig = Math.round(h * v), dif = castig - plan, rest = Math.abs(dif) < 1 ? 0 : dif, max = Math.max(castig, plan, 1), nume = plan === P.fulger ? "Fulger" : "Fulger Pro", ori = Math.floor(castig / plan);
    $("o-h").textContent = String(h).replace(".", ",") + (h === 1 ? " oră" : " ore"); $("o-v").textContent = v + " lei";
    $("c-b1").style.width = (castig / max) * 100 + "%"; $("c-b2").style.width = (plan / max) * 100 + "%";
    $("c-t1").textContent = castig + " lei"; $("c-t2").textContent = scris(plan) + " lei"; $("c-pn").textContent = nume;
    $("c-r").className = "res" + (rest >= 0 ? "" : " minus");
    $("c-tx").textContent = !rest ? `Timpul scutit valorează ${castig} lei, cam cât costă ${nume}. Ieși la egalitate.` : rest > 0 ? `Timpul scutit valorează ${castig} lei, ${nume} costă ${scris(plan)}. Ieși pe plus.${ori >= 2 ? ` Primești de ${ori}${ori >= 20 ? " de" : ""} ori cât dai.` : ""}` : plan === P.pro && castig >= P.fulger ? `Pentru tine ajunge Fulger simplu, la ${scris(P.fulger)} lei. Pro merită dacă îl folosești mult.` : `Timpul scutit valorează ${castig} lei, mai puțin decât abonamentul. Deocamdată varianta gratuită îți ajunge.`;
    tinta = rest; cancelAnimationFrame(anim); numar();
  };
  document.querySelectorAll("[data-pl]").forEach((b) => (b.onclick = () => { plan = +b.dataset.pl; document.querySelectorAll("[data-pl]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); f(); }));
  $("c-h").oninput = f; $("c-v").oninput = f; afis = tinta = 120 - plan;
}

// O zi cu Fulger: notificările de pe telefon.
if ($("z-ph")) {
  let cur = 0, auto;
  const ic = ["M12 8v4l3 2", "M4 6h16v12H4zM4 7l8 6 8-6", "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z", BOLT];
  const arata = (i) => {
    cur = i;
    document.querySelectorAll("[data-z]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.z === i)));
    $("z-ph").innerHTML = ZI.slice(0, i + 1).reverse().map((z, k) => { const n = ZI.indexOf(z); return `<div class="nt" style="${k ? "opacity:.45" : ""}"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="${n === 3 ? "#C6FF4A" : "none"}" stroke="#C6FF4A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ic[n]}"/></svg></span><span><b>${z.t} · ${z.ora}</b><span>${esc(z.m)}</span></span></div>`; }).join("");
  };
  document.querySelectorAll("[data-z]").forEach((b) => (b.onclick = () => { clearInterval(auto); arata(+b.dataset.z); }));
  arata(0);
  if (!calm) auto = setInterval(() => arata((cur + 1) % ZI.length), 3200);
}

// Erou: steluțe care fug de cursor și fulgere unde dai click.
const hero = $("hero");
if (hero) {
  const cv = document.createElement("canvas");
  cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:1";
  hero.prepend(cv);
  const cx = cv.getContext("2d");
  let Wd = 0, Ht = 0, mx = -999, my = -999, bolts = [], pts = [], sparks = [];
  const size = () => { const r = hero.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); Wd = r.width; Ht = r.height; cv.width = Wd * dpr; cv.height = Ht * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); if (!pts.length) pts = Array.from({ length: 90 }, () => ({ x: Math.random() * Wd, y: Math.random() * Ht, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, r: .6 + Math.random() * 1.6 })); };
  new ResizeObserver(size).observe(hero);
  const ramura = (x1, y1, x2, y2, adanc, arr) => {
    const segs = 14, p = [[x1, y1]];
    for (let i = 1; i < segs; i++) { const t = i / segs; p.push([x1 + (x2 - x1) * t + (Math.random() - .5) * 46 * (1 - t * .5), y1 + (y2 - y1) * t + (Math.random() - .5) * 10]); }
    p.push([x2, y2]); arr.push({ p, w: adanc ? 1.2 : 3 });
    if (adanc < 2) for (let k = 0; k < 2; k++) { const s = p[3 + Math.floor(Math.random() * (segs - 5))]; ramura(s[0], s[1], s[0] + (Math.random() - .5) * 160, s[1] + 40 + Math.random() * 90, adanc + 1, arr); }
  };
  const loveste = (x, y) => {
    const arr = []; ramura(x + (Math.random() - .5) * 120, -10, x, y, 0, arr);
    bolts.push({ arr, t: 0 });
    for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 4; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, t: 0 }); }
    pts.forEach((p) => { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1; if (d < 220) { p.vx += dx / d * (220 - d) / 40; p.vy += dy / d * (220 - d) / 40; } });
    hero.classList.remove("hit"); void hero.offsetWidth; hero.classList.add("hit");
  };
  hero.addEventListener("pointermove", (e) => { const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
  hero.addEventListener("pointerleave", () => { mx = my = -999; });
  hero.addEventListener("click", (e) => { const r = hero.getBoundingClientRect(); loveste(e.clientX - r.left, e.clientY - r.top); });
  hero.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loveste(Wd * .7, Ht * .6); } });
  const desen = () => {
    cx.clearRect(0, 0, Wd, Ht);
    for (const p of pts) {
      const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
      if (d < 130 && d > 0) { p.vx += dx / d * .35; p.vy += dy / d * .35; }
      p.vx *= .96; p.vy *= .96; p.vx += (Math.random() - .5) * .02; p.vy += (Math.random() - .5) * .02;
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x += Wd; if (p.x > Wd) p.x -= Wd; if (p.y < 0) p.y += Ht; if (p.y > Ht) p.y -= Ht;
      const near = d < 160 ? 1 - d / 160 : 0;
      cx.fillStyle = `rgba(198,255,74,${.25 + near * .75})`;
      cx.beginPath(); cx.arc(p.x, p.y, p.r + near * 1.8, 0, 7); cx.fill();
      if (near > .35) { cx.strokeStyle = `rgba(198,255,74,${near * .5})`; cx.lineWidth = .8; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(mx + (Math.random() - .5) * 8, my + (Math.random() - .5) * 8); cx.stroke(); }
    }
    bolts = bolts.filter((b) => (b.t += 1) < 26);
    for (const b of bolts) {
      const a = b.t < 3 ? 1 : Math.max(0, 1 - b.t / 26) * (b.t % 4 < 2 ? 1 : .55);
      cx.save(); cx.shadowColor = "#C6FF4A"; cx.shadowBlur = 24; cx.lineCap = "round"; cx.lineJoin = "round";
      for (const s of b.arr) { cx.strokeStyle = `rgba(238,255,201,${a})`; cx.lineWidth = s.w; cx.beginPath(); s.p.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.stroke(); }
      cx.restore();
      if (b.t < 4) { cx.fillStyle = `rgba(198,255,74,${.12 - b.t * .03})`; cx.fillRect(0, 0, Wd, Ht); }
    }
    sparks = sparks.filter((s) => (s.t += 1) < 40);
    for (const s of sparks) { s.vy += .12; s.x += s.vx; s.y += s.vy; cx.fillStyle = `rgba(198,255,74,${1 - s.t / 40})`; cx.fillRect(s.x, s.y, 2.2, 2.2); }
  };
  let viz = true;
  new IntersectionObserver(([e]) => (viz = e.isIntersecting)).observe(hero);
  let nextAuto = performance.now() + 1500;
  const bucla = (t) => {
    if (viz && !document.hidden) {
      if (t > nextAuto) { loveste(Wd * (.55 + Math.random() * .4), Ht * (.4 + Math.random() * .5)); nextAuto = t + 4500 + Math.random() * 3000; }
      desen();
    }
    requestAnimationFrame(bucla);
  };
  if (calm) { size(); desen(); } else requestAnimationFrame(bucla);
}

// Pe toată pagina: scântei mici care se iau după cursor (doar cu mouse).
if (!calm && matchMedia("(pointer:fine)").matches) {
  const tc = document.createElement("canvas");
  tc.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:30";
  tc.setAttribute("aria-hidden", "true");
  document.body.append(tc);
  const tx = tc.getContext("2d"); let sc = [], merge = false;
  const ts = () => { const d = Math.min(2, devicePixelRatio || 1); tc.width = innerWidth * d; tc.height = innerHeight * d; tx.setTransform(d, 0, 0, d, 0, 0); };
  ts(); addEventListener("resize", ts);
  const tl = () => { tx.clearRect(0, 0, innerWidth, innerHeight); sc = sc.filter((s) => (s.t += 1) < 28); for (const s of sc) { s.vy += .06; s.x += s.vx; s.y += s.vy; tx.fillStyle = `rgba(198,255,74,${.9 - s.t / 31})`; tx.fillRect(s.x, s.y, 2, 2); } if (sc.length) requestAnimationFrame(tl); else merge = false; };
  addEventListener("pointermove", (e) => { for (let i = 0; i < 2; i++) sc.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - .5) * 1.6, vy: (Math.random() - .5) * 1.6 - .4, t: 0 }); if (!merge) { merge = true; requestAnimationFrame(tl); } });
}

// Lumina verde care urmărește cursorul pe căsuțe, iar căsuța vine puțin după el și se întoarce când ieși.
if (matchMedia("(pointer:fine)").matches) {
  const stare = new Map();
  let ruleaza = false;
  const pas = () => {
    let viu = false;
    for (const [el, s] of stare) {
      s.x += (s.tx - s.x) * .14; s.y += (s.ty - s.y) * .14; s.r += (s.tr - s.r) * .12;
      el.style.transform = `translate3d(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px,0) rotate(${s.r.toFixed(2)}deg)`;
      if (Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) + Math.abs(s.r - s.tr) > .05) viu = true;
      else if (!s.in) { el.style.transform = ""; stare.delete(el); }
    }
    if (viu || stare.size) requestAnimationFrame(pas); else ruleaza = false;
  };
  const porneste = () => { if (!calm && !ruleaza) { ruleaza = true; requestAnimationFrame(pas); } };
  document.addEventListener("pointermove", (e) => {
    const el = e.target.closest?.(".card, .lead");
    for (const [x, s] of stare) if (x !== el && s.in) { s.in = false; s.tx = s.ty = s.tr = 0; }
    if (!el) return porneste();
    const b = el.getBoundingClientRect();
    el.style.setProperty("--mx", e.clientX - b.left + "px"); el.style.setProperty("--my", e.clientY - b.top + "px");
    if (calm) return;
    const s = stare.get(el) || { x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0, in: true };
    s.in = true; stare.set(el, s);
    const mare = el.classList.contains("lead") ? .35 : 1;
    const dx = (e.clientX - (b.left + b.width / 2)) / (b.width / 2), dy = (e.clientY - (b.top + b.height / 2)) / (b.height / 2);
    s.tx = dx * 14 * mare + Math.max(-6, Math.min(6, e.movementX * .6)) * mare;
    s.ty = dy * 10 * mare + Math.max(-6, Math.min(6, e.movementY * .6)) * mare;
    s.tr = dx * 1.6 * mare;
    porneste();
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { for (const s of stare.values()) { s.in = false; s.tx = s.ty = s.tr = 0; } porneste(); });
}

// Caută în blog: fără diacritice, cu forme apropiate ale cuvintelor și câteva sinonime.
const fara = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ş/g, "s").replace(/ţ/g, "t");
const STOP = new Set("si de la in cu pe un o ce e sa care mai pentru din ca cum se nu da al ale lui ei sau dar ma te il le am ai are este sunt fi cat cate cati vs".split(" "));
const SIN = { gratis: ["gratuit", "free", "0 lei", "fara bani"], gratuit: ["gratis", "free"], free: ["gratis", "gratuit"], pret: ["cost", "lei", "bani", "abonament", "plat"], cost: ["pret", "lei", "bani"], costa: ["pret", "lei", "cost"], bani: ["lei", "pret", "cost"], ieftin: ["pret", "lei", "gratis"], scump: ["pret", "lei"], ai: ["inteligenta artificiala"], chatgpt: ["chat gpt"], gpt: ["chatgpt"], romana: ["roman", "romaneste"], telefon: ["apel", "suna", "voce"], apel: ["suna", "telefon", "voce"], voce: ["apel", "vocal"], parinti: ["parintii", "bunici"] };
const radacina = (w) => (w.length > 5 ? w.slice(0, 5) : w);
const forme = (w) => [w, radacina(w), ...(SIN[w] || [])];
const cuvinte = (q) => fara(q).replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((w) => w.length > 1 && !STOP.has(w));
const rxPrim = (n, fm) => { const m = new RegExp("(^|[^a-z0-9])(" + fm.replace(/ /g, "\\s+") + "[a-z0-9]*)").exec(n); return m ? [m.index + m[1].length, m[2].length] : null; };
const marcheaza = (orig, cuv) => {
  const n = fara(orig), z = [];
  for (const w of cuv) for (const fm of forme(w)) { const r = new RegExp("(^|[^a-z0-9])(" + fm.replace(/ /g, "\\s+") + "[a-z0-9]*)", "g"); let m; while ((m = r.exec(n))) z.push([m.index + m[1].length, m.index + m[0].length]); }
  z.sort((x, y) => x[0] - y[0]);
  let out = "", i = 0;
  for (const [a, b] of z) { if (a < i) continue; out += esc(orig.slice(i, a)) + "<mark>" + esc(orig.slice(a, b)) + "</mark>"; i = b; }
  return out + esc(orig.slice(i));
};
const fragment = (orig, cuv) => {
  const n = fara(orig); let poz = -1, lung = 0;
  for (const w of cuv) for (const fm of forme(w)) { const m = rxPrim(n, fm); if (m && (poz < 0 || m[0] < poz)) { poz = m[0]; lung = m[1]; } }
  if (poz < 0) return esc(orig.slice(0, 140)) + (orig.length > 140 ? "…" : "");
  const st = Math.max(0, orig.lastIndexOf(" ", Math.max(0, poz - 60)) + 1), sf = Math.min(orig.length, poz + lung + 90);
  return (st > 0 ? "…" : "") + marcheaza(orig.slice(st, sf), cuv) + (sf < orig.length ? "…" : "");
};
const INDEX = CAUTA.map((a) => ({ a, f: [[fara(a.t), 8], [fara(a.c), 6], [fara(a.d), 4], [fara(a.p), 3], [fara(a.x), 1]] }));
const caut = (q) => {
  const cuv = cuvinte(q);
  if (!cuv.length) return [];
  const rx = (w) => new RegExp("(^|[^a-z0-9])" + w.replace(/ /g, "\\s+"), "g");
  return INDEX.map((d) => {
    let scor = 0, toate = true;
    for (const w of cuv) {
      let s = 0;
      for (const [txt, g] of d.f) for (const [i, fm] of forme(w).entries()) { const n = (txt.match(rx(fm)) || []).length; if (n) s += g * Math.min(n, 4) * (i === 0 ? 1 : i === 1 ? .8 : .5); }
      if (!s) toate = false; scor += s;
    }
    return { a: d.a, scor: toate ? scor * 2 : scor * .4, cuv };
  }).filter((r) => r.scor > 0).sort((x, y) => y.scor - x.scor);
};
const SUG = ["ChatGPT gratis", "în română", "cât costă", "asistent AI", "apel vocal", "pentru părinți"];
const lupa = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
let cs, csq, csr, ales = 0, ultim = null;
const mini = (s) => `<span class="mini"><img src="/blog/img/${s}-mic.jpg" alt="" width="640" height="360" loading="lazy"></span>`;
const deseneaza = () => {
  const q = csq.value.trim();
  if (!q) {
    csr.innerHTML = `<div class="lbl">Caută des</div><div class="sug">${SUG.map((x) => `<button type="button">${esc(x)}</button>`).join("")}</div><div class="lbl">Toate articolele</div>` + CAUTA.map((a, i) => `<a class="rz" role="option" href="/blog/${a.s}" aria-selected="${i === ales}">${mini(a.s)}<span><b>${esc(a.t)}</b><small>${a.z} · ${a.m} min</small></span></a>`).join("");
    return;
  }
  const r = caut(q);
  if (!r.length) { csr.innerHTML = `<p class="gol">N-am găsit nimic despre <b>„${esc(q)}”</b>. Încearcă alt cuvânt, de exemplu:</p><div class="sug">${SUG.slice(0, 4).map((x) => `<button type="button">${esc(x)}</button>`).join("")}</div>`; return; }
  csr.innerHTML = `<div class="lbl">${r.length === 1 ? "Un articol" : r.length + " articole"}</div>` + r.map(({ a, cuv }, i) => `<a class="rz" role="option" href="/blog/${a.s}#q=${encodeURIComponent(q)}" aria-selected="${i === ales}">${mini(a.s)}<span><b>${marcheaza(a.t, cuv)}</b><small>${fragment(a.x, cuv)}</small></span></a>`).join("");
};
const fa = () => {
  if (cs) return;
  cs = document.createElement("div"); cs.className = "cs"; cs.setAttribute("role", "dialog"); cs.setAttribute("aria-modal", "true"); cs.setAttribute("aria-label", "Caută în blog");
  cs.innerHTML = `<div class="cs-box"><div class="cs-in">${lupa}<input id="cs-q" type="search" placeholder="Ce cauți? De exemplu: gratis, preț, în română" autocomplete="off" spellcheck="false" aria-label="Caută în blog" aria-controls="cs-r"><button class="cs-x" type="button" aria-label="Închide căutarea">Esc</button></div><div class="cs-r" id="cs-r" role="listbox" aria-label="Rezultate"></div><div class="cs-ft"><span><kbd>↑</kbd> <kbd>↓</kbd> alegi</span><span><kbd>Enter</kbd> deschizi</span><span><kbd>Esc</kbd> închizi</span></div></div>`;
  document.body.append(cs); csq = $("cs-q"); csr = $("cs-r");
  csq.addEventListener("input", () => { ales = 0; deseneaza(); });
};
const deschide = () => { fa(); ultim = document.activeElement; cs.classList.add("on"); document.body.style.overflow = "hidden"; ales = 0; deseneaza(); setTimeout(() => { csq.focus(); csq.select(); }, 20); };
const inchide = () => { cs.classList.remove("on"); document.body.style.overflow = ""; ultim?.focus?.(); };
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-cauta]")) return deschide();
  if (!cs || !cs.classList.contains("on")) return;
  const b = e.target.closest(".sug button"); if (b) { csq.value = b.textContent; ales = 0; deseneaza(); csq.focus(); return; }
  if (e.target.closest("a.rz")) return inchide();
  if (e.target === cs || e.target.closest(".cs-x")) inchide();
});
document.addEventListener("keydown", (e) => {
  const tast = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
  if (!cs || !cs.classList.contains("on")) { if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !tast)) { e.preventDefault(); deschide(); } return; }
  const rz = [...csr.querySelectorAll("a.rz")];
  if (e.key === "Escape") { e.preventDefault(); inchide(); }
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!rz.length) return; ales = (ales + (e.key === "ArrowDown" ? 1 : -1) + rz.length) % rz.length; rz.forEach((x, i) => x.setAttribute("aria-selected", String(i === ales))); rz[ales].scrollIntoView({ block: "nearest" }); }
  else if (e.key === "Enter" && rz[ales] && document.activeElement === csq) { e.preventDefault(); rz[ales].click(); }
  else if (e.key === "Tab") { const f = [csq, cs.querySelector(".cs-x"), ...rz, ...csr.querySelectorAll(".sug button")]; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
});
// Venit din căutare: du-te la primul paragraf unde apare ce ai căutat și luminează-l puțin.
const gasit = () => {
  if (!location.hash.startsWith("#q=")) return;
  const q = decodeURIComponent(location.hash.slice(3)); history.replaceState(null, "", location.pathname);
  const cuv = cuvinte(q);
  const el = [...document.querySelectorAll(".body p, .body li, .body h2, .body h3")].find((x) => cuv.some((w) => forme(w).some((fm) => rxPrim(fara(x.textContent), fm))));
  if (!el) return;
  el.classList.add("gasit"); el.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  setTimeout(() => el.classList.add("gata"), 2200);
};
addEventListener("hashchange", gasit);
if (document.querySelector(".ar")) setTimeout(gasit, 80);

// Bara de citit, cu fulgerul pe ea.
const pg = $("pg");
if (pg) addEventListener("scroll", () => { const h = document.documentElement; const p = Math.min(100, (h.scrollTop / Math.max(1, h.scrollHeight - innerHeight)) * 100); pg.style.width = p + "%"; pg.classList.toggle("on", p > 1); }, { passive: true });
})();

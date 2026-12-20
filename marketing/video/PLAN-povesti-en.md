# Clipuri poveste în engleză, pentru SUA

Șapte clipuri, câte unul pentru fiecare poveste românească. Sunt adaptate, nu traduse cuvânt cu cuvânt: situațiile sunt ale unui om din SUA (IRS în loc de ANAF, factura medicală, contractul de închiriere, scrisoarea de la oraș, „small business” în loc de firmă mică). Fișierele sunt în `marketing/video/en/`.

## Aceleași reguli ca la clipurile românești
- Prima jumătate e numai poveste. Fulger intră pe la jumătate („That's where Fulger started.”).
- Prețul doar la final: pe ecran „25 LEI A MONTH (ABOUT $6)”, sub el „launch price until February 1, 2027”, apoi fulger.app. În voce: „Twenty-five lei a month, about six dollars, on fulger dot app.” Ultima frază înainte de preț: „If you want to be part of the story, try it.”
- **Refăcut pe 20 decembrie 2026** (vezi `taieturi.cjs`): toate cele 7 clipuri se termină acum cu „$5.99 A MONTH”, fără rândul de lansare, iar vocea de preț e înlocuită cu „Five ninety-nine a month, on fulger dot app.” (`poveste/en/pret.mp3`). Textele de mai jos sunt vocea originală: în Forgetting au căzut „We could have made it message you all day. We chose to message you only when it's worth it.”, iar în Morning „We could have made it show you everything. We chose to have it tell you only what matters. The rest can wait.”, cu scenele lor.
- Fără „free”, „only”, „best”, „cheapest”. Fără nume de alte firme sau de alte asistente. Fără oameni, cifre sau păreri inventate. Fără emoji.
- Nu sună niciodată a înlocuitor pentru medic, avocat sau contabil („It doesn't replace your accountant. But it tells you when you actually need one.”).
- Textul stă în afara treimii de jos a ecranului.
- Am păstrat doar ce e adevărat și în SUA: aplicația are mod englez (src/lib/limba.ts), are voce engleză la apel, iar în engleză panoul „Personalizează” se cheamă „Your style”, cu „Learns how you talk”. „Made in Romania” e adevărat, așa că apare în Drum.

## Vocea
„Nick”, o voce americană caldă, firească. Este chiar vocea în engleză a aplicației la apeluri (`VOCE_EN` din src/lib/limba.ts), deci clipul sună ca Fulger când te sună în engleză. Riko e o voce românească (are accent românesc). Pe ea n-am încercat-o în engleză. O singură generare pe clip, iar timpii cuvintelor sunt luați din transcriere.

## Durate și momentul în care apare Fulger
| clip | fișier | durată | „Fulger” se aude la |
|---|---|---|---|
| Drum | fulger-story-drum.mp4 | 83,4 s | 26% (ca în română, unde e numit pe la 25%) |
| Paperwork | fulger-story-paperwork.mp4 | 82,0 s | 40% |
| Forgetting | fulger-story-forgetting.mp4 | 71,1 s | 43% |
| Evenings | fulger-story-evenings.mp4 | 72,1 s | 46% |
| Message | fulger-story-message.mp4 | 76,8 s | 47% |
| Hands | fulger-story-hands.mp4 | 75,6 s | 48% |
| Morning | fulger-story-morning.mp4 | 76,4 s | 46% |

Toate sunt 1080x1920 (9:16), cu voce și sunet.

## Clipul 1 — „Drum” (verde) · `en/fulger-story-drum.mp4`
What makes an AI assistant so expensive? An assistant is a model, servers, and time while it learns. But big companies add more to the price: fancy offices, ads, and huge marketing budgets. And yes, their assistants are genuinely good. It's just that a lot of people don't want to pay twenty dollars a month.
**That's where Fulger started.** We wanted anyone to have an assistant that actually helps. No fancy offices, no big ads. Just what helps you. We built it in Romania, and taught it plain English, for bills, letters, and the fine print. Version after version. We were after three things: to talk naturally, to remember what you tell it, and to help you even when you haven't asked. Then we connected it to what you use every day: your email, your calendar, and your phone. It reads your email, tells you what matters, sets reminders, and if you want, it calls you. All of it for about twenty cents a day. We could have made it pricier. But we chose to make it as good as we can, at a price that's as fair as it gets. Today, Fulger is on version one point three. And it keeps growing. What's next? Doing more and more, so you don't have to. If you want to be part of the story, try it. Twenty-five lei a month, about six dollars, on fulger dot app.

Ce s-a schimbat față de română:
- „peste o sută de lei pe lună” a devenit „twenty dollars a month”, cât costă de obicei un asistent plătit în SUA.
- Prețurile care urcă pe ecran sunt în dolari ($4.99 până la $19.99), iar eticheta de pe raft e „$19.99 / month”.
- „L-am învățat românește, cu ANAF, facturi și hârtii de la primărie” a devenit „We built it in Romania, and taught it plain English, for bills, letters, and the fine print”. Eticheta „ECHIPA FULGER · ROMÂNIA” a devenit „MADE IN ROMANIA”.
- „mai puțin de un leu pe zi” a devenit „about twenty cents a day”, iar moneda de pe ecran arată „20¢”.

## Clipul 2 — „Paperwork” (albastru) · `en/fulger-story-paperwork.mp4`
Why can one official letter ruin your whole day? You open the envelope and find deadlines, legal references, and words nobody actually uses. And you wonder: did I do something wrong? Do I have to pay? By when? So what do you do? You call a cousin, ask your accountant, search online. And those people genuinely help. It's just that you can't call someone about every letter, at ten at night. So a lot of people leave it for tomorrow. And tomorrow, sometimes, the deadline passes.
**That's where Fulger started.** We wanted anyone to be able to snap a photo of a letter and find out right away, in plain English, what it says. So we taught it the language of paperwork: IRS notices, medical bills, leases, letters from the city. Version after version. We were after three things: to explain it simply, to tell you what you need to do, and to remind you of the deadline before it passes. It doesn't replace your accountant. But it tells you when you actually need one. We could have built it just for businesses. We chose to build it for anyone with a letter on the table. Today it helps with your paperwork, your email, and your calendar. And it keeps growing. If you want to be part of the story, try it. Twenty-five lei a month, about six dollars, on fulger dot app.

Ce s-a schimbat față de română:
- „scrisoare de la stat” a devenit „official letter”.
- „pe românește” a devenit „in plain English”.
- „ANAF, primărie, facturi, contracte” a devenit „IRS notices, medical bills, leases, letters from the city”. Pe ecran apar IRS / MEDICAL / LEASE / CITY.
- Pe hârtia din desen scrie NOTICE, „pursuant to”, „taxpayer”, „balance due”.

## Clipul 3 — „Forgetting” (mov) · `en/fulger-story-forgetting.mp4`
How many things did you forget this week? A bill. A birthday. A call you were supposed to make. Not because you don't care. But because you've got too much on your mind at once. So you make lists. Notes. Alarms. Dozens of alarms. And they're good, they really help. It's just that you have to remember to open them. And when you're tired, that's exactly what you forget. And you find out too late: from a late fee, from an upset friend, or from a client who stops calling.
**That's where Fulger started.** We asked ourselves: what if the assistant did the remembering, instead of you? The first version just answered questions. Then it learned to remember what you tell it. Then to message you first, when there's something to say. And when it really matters, it calls you. We could have made it message you all day. We chose to message you only when it's worth it. You've got enough on your plate. Let it do the remembering. Today it remembers, messages you first, and calls you. And it keeps growing. If you want to be part of the story, try it. Twenty-five lei a month, about six dollars, on fulger dot app.

Ce s-a schimbat față de română: „penalizare” a devenit „late fee”. Etichetele de pe ecran sunt LATE FEE / UPSET FRIEND / LOST CLIENT. Restul poveștii e la fel, pentru că uitatul e același peste tot.

## Clipul 4 — „Evenings” (portocaliu) · `en/fulger-story-evenings.mp4`
What time does your workday actually end? You close up at six. Then come the emails. The quotes. The invoices. Customers asking if you've still got something in stock. When you run a small business, you're the boss, the assistant, and the bookkeeper. And you do it all at night, tired, on your phone. You could hire someone. And a good hire really does take the load off. It's just that help costs a paycheck, and when you're starting out, you can't afford it. So you stay up another hour. And another.
**That's where Fulger started.** We wanted small business owners to have some help too, without paying a salary. First we taught it to write like you, in your tone. Then to read your business email and tell you briefly what matters. Then to set up your meetings and remind you of due dates. We could have built it for big companies. We chose to build it for people who do it all themselves. Today it writes, reads, reminds you, and calls you when it really matters. And it keeps growing. If you want to be part of the story, try it. Twenty-five lei a month, about six dollars, on fulger dot app. And take your evenings back.

Ce s-a schimbat față de română:
- „firmă mică” a devenit „small business”.
- „șef, secretară, contabil” a devenit „the boss, the assistant, and the bookkeeper”.
- „un salariu” a devenit „a paycheck”.
- „scadențe” a devenit „due dates”.
- Pe ecran apar CLOSED, QUOTE, INVOICE, „Still in stock?”.
- Finalul are în plus, deasupra logo-ului, „And take your evenings back.”

## Clipul 5 — „Message” (alb) · `en/fulger-story-message.mp4`
How many times did you rewrite the same message today? One to your landlord. One to the bank. One to a client who hasn't paid. You write it. It sounds too harsh. You delete it. Now it sounds like you're apologizing. You write it one more time. And again. Ten versions, for three lines. So you ask someone what they think. And a good friend really does help. It's just that they'd write it like them, not like you. You think about that message on the way home, and at dinner. And it just sits there, unsent, in your drafts. Until tomorrow. And another day.
**That's where Fulger started.** We wanted you to just say what you mean, and get the message back, ready to send. In your tone. So first we taught it to write clearly. Then to learn how you talk, in your own words. Version after version. We were after three things: to sound like you, to be polite without being weak, and to keep it short. We could have made it write by the book. We chose to make it write like you. Today it writes your messages, reads your email, and remembers how you talk. And it keeps growing. If you want to be part of the story, try it. Twenty-five lei a month, about six dollars, on fulger dot app.

Ce s-a schimbat față de română:
- „proprietar” a devenit „landlord”.
- „ca la carte” a devenit „by the book”.
- Panoul din aplicație apare cu numele lui din engleză: YOUR STYLE › „Learns how you talk”.
- Mesajele din exemplu sunt „Hey!” / „Thanks a lot” / „Talk soon”.

## Clipul 6 — „Hands” (roz) · `en/fulger-story-hands.mp4`
How much of your day goes by with your hands full? You're cooking. Carrying groceries. Holding the baby. Doing the dishes. And right then, a thought hits you: I need to call the mechanic. I need to pay something. I need to get back to someone. But on your phone, everything has to be typed. With one finger. On a tiny screen. So you tell yourself: I'll do it later. And later, the thought is gone. Voice memos really do help. It's just that then you have to listen to them yourself, one by one. And do what they say yourself. So the list in your head keeps growing.
**That's where Fulger started.** We wanted a helper you could simply talk to. So first we taught it to listen. You send it a voice message, and it understands. Then to answer you back, in a warm voice. Then to call you, when it really matters. And to remember what you told it. Version after version. We could have let it just type. We chose to make it talk, too. You talk. It remembers. Today it listens, talks, remembers, and calls you. And it keeps growing. If you want to be part of the story, try it. Twenty-five lei a month, about six dollars, on fulger dot app.

Ce s-a schimbat față de română:
- „sacoșele” a devenit „groceries”.
- „service” a devenit „the mechanic”.
- „notițe vocale” a devenit „voice memos”.
- Etichetele de pe ecran sunt COOKING / GROCERIES / THE BABY / DISHES, CALL THE MECHANIC / PAY / REPLY.

## Clipul 7 — „Morning” (verde) · `en/fulger-story-morning.mp4`
What's the first thing you do in the morning? You're barely awake, and you're already looking at your phone. Emails. Notifications. Your calendar. A group chat that was busy all night. You look for what matters today, among a hundred things that don't. And something still slips by. A meeting that got moved. A bill that's due. A reminder you set a month ago. The apps are good. Each one shows you its own piece. It's just that you have to put it all together. At seven in the morning. With your eyes half closed. So you start the day in a rush. And your coffee goes cold.
**That's where Fulger started.** We wanted you to ask just one thing in the morning: what do I have today? And get a short answer. So first we connected it to your email and your calendar. Then taught it to remind you of what you asked, right at the time you asked. And when it has something to tell you, to message you first. Version after version. We could have made it show you everything. We chose to have it tell you only what matters. The rest can wait. Today it reads your email, knows your calendar, and messages you first. And it keeps growing. If you want to be part of the story, try it. Twenty-five lei a month, about six dollars, on fulger dot app.

Ce s-a schimbat față de română:
- „grupul” a devenit „group chat”.
- „7 dimineața” a devenit „7 a.m.”
- Bulele de pe ecran sunt „Did you see?”, „Tomorrow?”, „Who's coming?”.
- Ca în română, nu promitem un rezumat automat de dimineață: „what do I have today?” e o întrebare pe care o pui tu.

## Cum merge motorul în engleză
- Fiecare clip englez (`drum-en`, `hartia-en`, …) e în `poveste2-en.cjs` și refolosește scenele clipului românesc. Diferă vocea (`poveste/en/<x>.mp3`, cu timpii în `poveste/en/<x>-cuvinte.json`), titlurile și etichetele din desene. Etichetele sunt traduse prin dicționarul `tr`, iar un text care nu mai încape e micșorat automat.
- Textul englez are exact aceleași propoziții, în aceeași ordine, ca vocea românească. Motorul pune cap la cap începutul fiecărei propoziții, plus câteva ancore din mijlocul propozițiilor (`anc`), și mută pe vocea engleză tot ce era legat de cuvintele românești. Titlurile și subtitrarea merg direct pe timpii cuvintelor englezești.
- Clipurile românești se fac exact ca înainte. Am verificat cadru cu cadru: Seara în română iese identică.

## Cum se refac
`node poveste2.cjs drum-en hartia-en uitatul-en seara-en mesajul-en mainile-en dimineata-en`. Clipurile ies în `en/fulger-story-<nume>.mp4`. Pentru probă: `node poveste2.cjs <id> --proba`.
Dacă schimbi un text în engleză, trebuie refăcută vocea. Textul nou trebuie să aibă tot atâtea propoziții, în aceeași ordine. Prețul de 25 de lei e de lansare: de la 1 februarie 2027 se reface finalul, împreună cu suma în dolari.

# Două povești noi, doar în engleză (preț fix în dolari)

Spre deosebire de cele șapte de mai sus, acestea nu au un clip românesc pe care să-l urmeze: sunt scrise direct în engleză, cu scenele lor. Aceeași voce (Nick, aceleași setări, o singură generare pe clip), aceiași 15 pași, același aspect.

Prețul e cel fix pentru engleză: în voce „Five ninety-nine a month, on fulger dot app.”, pe ecran banda „$5.99 A MONTH” și fulger.app. Fără rândul cu prețul de lansare și fără lei. E o opțiune pe clip (`pret` în `final`), așa că cele șapte clipuri vechi rămân neschimbate.

| clip | fișier | temă | durată | „Fulger” se aude la |
|---|---|---|---|---|
| Inbox | fulger-story-inbox.mp4 | albastru | 86,4 s | 45% |
| Photos | fulger-story-photos.mp4 | roz | 77,8 s | 47% |

Temele: printre clipurile englezești, verde apare de două ori, iar celelalte câte o dată. Am luat albastru (se potrivește cu mailul) și roz.

## Clipul 8 — „Inbox” (albastru) · `en/fulger-story-inbox.mp4`
How many emails did you get today? Newsletters. Sales. Receipts. Updates from apps you forgot you even had. And somewhere in that pile, one email actually matters. Your landlord, asking about the lease. A client, waiting for an answer. A payment that didn't go through. And you see it three days later. Under forty promos. So you check your inbox again. And again. Between meetings. At dinner. In bed. Just in case. Filters and folders really do help. It's just that you set them up once, and your email keeps changing. And you still have to look, every single time.
**That's where Fulger started.** We wanted your inbox to tell you when something matters, so you can stop checking it all day. So first we taught it to read your email, and tell you what's important. Then we connected your Gmail and your work email. Then we taught it to keep watch: every fifteen minutes, it checks what's new. And when something important comes in, it messages you. Version after version. Three things, every time: who it's from, what it's about, and what you need to do. We could have made it report every email. We chose to tell you what matters. The promos can wait. Today it reads your email, keeps watch, and messages you first. And it keeps growing. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

Titluri sus: „How many emails *today?*” · „Newsletters. Sales. Receipts. *Updates.*” · „Somewhere in the pile, *one email matters.*” · „Landlord. Client. *A payment.*” · „Three days later. *Under forty promos.*” · „Again. And again. *Just in case.*” · „Filters. Folders. They help. *Email keeps changing.*” · „*You still have to look.* Every single time.” · „That's where Fulger started.” · „Your inbox tells you. Stop checking.” · „Reads your email. What's important.” · „Gmail. Work email.” · „Every 15 minutes. Important? It tells you.” · „Version after version.” · „Who. What. What to do.” · „We chose: what matters.” · „The promos can wait.” · „Reads. Watches. Messages. It keeps growing.”

Ce e verificat în aplicație:
- În Conexiuni, la Gmail și la mailul de serviciu (IMAP), există opțiunea „Tell me when an important email comes in”, cu „Checks every 15 minutes, skips promos” (src/app/(telefon)/fulger/panouri.tsx, dictionar-en.ts).
- Paza se uită la 15 minute (src/lib/gmail-paza.ts). Dacă e ceva important, Fulger scrie în chat și trimite notificare.
- Ce socotește important (src/lib/fulger.ts, `mailImportant`): cineva care îți scrie personal și așteaptă răspuns, bani (facturi, plăți, probleme la cont), termene, întâlniri, livrări de azi, documente oficiale, alerte de cont. Newsletterele și reclamele nu. Mesajul spune de la cine e, despre ce e și ce ai de făcut.
- Nu spunem că răspunde la mailuri sau că le trimite: Gmail e legat doar pentru citit.

## Clipul 9 — „Photos” (roz) · `en/fulger-story-photos.mp4`
How often do you look at something, and have no idea what it means? A parking sign with four different rules on it. The tag on your favorite sweater, covered in tiny symbols. A code blinking on the dishwasher. A menu where you can't pronounce half the dishes. So you guess. You park, and hope. You wash the sweater anyway, and it shrinks. You point at the menu, and order the burger. Searching online really does help. It's just that first, you have to know what to type. And how do you type a symbol? So you scroll through ten pages, and you're still not sure.
**That's where Fulger started.** We wanted you to just take a photo, and ask. So first we taught it to see. You send it a photo, and it tells you what's in it. Then to explain it in plain English, in a few words. Version after version. We were after three things: what it is, what it means for you, and what to watch out for. We could have made it describe every detail it sees. We chose to make it tell you what you need to know. Short and clear. Today it looks at your photos, explains them, and answers your questions. And it keeps growing. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

Titluri sus: „You look at something. *No idea what it means.*” · „A parking sign. *Four rules.*” · „A sweater tag. *Tiny symbols.*” · „A blinking code. A menu. *Can't say it.*” · „*So you guess.* And hope.” · „Searching helps. *But what do you type?*” · „Ten pages. *Still not sure.*” · „That's where Fulger started.” · „Take a photo. Ask.” · „It sees. Tells you what's in it.” · „Plain English. A few words.” · „Version after version.” · „What it is. What it means. What to watch out for.” · „We chose: what you need to know.” · „Short and clear.” · „Looks. Explains. Answers. It keeps growing.”

Ce e verificat în aplicație:
- Poți trimite poze în chat (până la 4 într-un mesaj). Dacă trimiți doar poza, fără text, Fulger îți spune pe scurt ce vede și ce i se pare important (src/lib/fulger.ts, src/lib/poze.ts).
- Pentru hârtii îți spune ce e, ce ai de făcut și ce te poate costa. Nu spunem nimic despre medic sau analize.
- Pozele au o limită pe zi (Fulger 5, Fulger Pro 30), așa că nu promitem „oricâte”.
- Parcarea apare doar ca indicator: omul e pe jos, nu conduce și nu ține telefonul la volan.

## Cum merg clipurile doar în engleză
- Sunt în `poveste2-en.cjs`, în `NOU` (`inbox-en`, `photos-en`). Nu au `ro`, deci motorul nu aliniază nimic: indicii din scene sunt chiar indicii cuvintelor din vocea engleză (`poveste/en/e-cuvinte.json`, `poveste/en/p-cuvinte.json`), ca la clipurile românești.
- Scenele noi sunt în `poveste2.html` (`ib_*`, `ph_*`, `x_restul`). Restul (`pornit`, `versiuni`, `masa`, `alege`, `hub`, `parte`, `final`) sunt cele comune.
- Etichetele comune („Tap below ↓”, „YOU”) se traduc prin `TR`, ca la celelalte clipuri englezești.
- Se refac cu `node poveste2.cjs inbox-en photos-en`.
- Clipurile vechi nu se schimbă. Am comparat cadru cu cadru (la fiecare 0,3 secunde) motorul nou cu cel de dinainte: Message (engleză) iese identic, iar Seara (română) identic, în afară de câțiva pixeli care diferă și între două randări cu același motor. Fișierele mp4 vechi au rămas neatinse.

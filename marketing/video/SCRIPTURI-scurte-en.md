# Short scripts: English (US)

The plan is in `PLAN-format-nou.md`. Nothing has been rendered and no voice has been generated.

---

> ## STOP: read this before anything runs
>
> **1. No paid English ads until checkout really charges US prices.**
> - Today the app charges everyone in lei: `currency: "ron"`, `locale: "ro"`, set in `src/lib/stripe.ts` and used by the routes under `src/app/api/plata/`.
> - These scripts promise **$5.99 a month** (Fulger) and **$15.99 a month** (Fulger Pro).
> - Do not post or boost a single EN clip with a price until an English-language user who taps the link is actually charged $5.99 or $15.99 in USD.
> - Showing a price we don't charge is a deceptive-pricing problem under the FTC Act, Section 5.
>
> **2. Fix the in-app texts too.**
> - `src/lib/limba.ts` still tells English users "Prices are in lei".
> - The plan text in `src/lib/identitate.ts` quotes lei.
> - Both must match $5.99 and $15.99 before launch, or the assistant will contradict the ad.
>
> **3. The 7 existing EN story clips are out of date.**
> - Drum, Paperwork, Forgetting, Evenings, Message, Hands and Morning end with "Twenty-five lei a month, about six dollars, on fulger dot app."
> - Each needs a new last voice line ("Five ninety-nine a month, on fulger dot app.") and a new final card ("$5.99 A MONTH").
> - Update `en/CAPTIONS.md` the same way.
>
> **4. No launch-price line in English.** The $5.99 and $15.99 prices are fixed, so no "until January 31" line appears anywhere in this file.

---

**Voice:** Nick.
- The 15 s and 30 s cut-downs reuse the existing EN story voices in `poveste/en/*.mp3`, with word timings from `poveste/en/*-cuvinte.json`. The sentence numbers (P00, P01…) are the same as in Romanian.
- One new Nick line is needed for every cut-down: **"Five ninety-nine a month, on fulger dot app."** (estimated at about 3.0 s). Generate it once and splice it in place of the old price sentence.
- Episodes (EP), demos (DM) and U-01 need new voice, one generation per clip, after the copy is approved.

**How to read the scripts:**
- **Timings.** Seconds are computed from the real word timings: voice starts at 0.4 s, there is a 0.25 s gap between cut segments, and the end card holds 2.4 s after the last word. The new price line's timing is an estimate until it is generated.
- **Top title.** `*word*` = red (the problem), `_word_` = theme colour (the fix), `/` = line break.
- **On screen.** Captions run word by word. Nothing goes in the bottom third.
- **Price end card.** Bolt, FULGER, the band "$5.99 A MONTH", fulger.app. There is no launch line.
- **Hashtags.** US hashtags, 3 to 5 per post.

**Words we never use:** free, only (as a claim), best, cheapest, #1, any competitor or AI-vendor name, invented reviews or numbers.

---

## A. 15-second cut-downs

### T15-01 · Drum · 15.3 s · Neon Green
**Voice (`poveste/en/d.mp3`): P00 + P13 + new price line**
> What makes an AI assistant so expensive? It reads your email, tells you what matters, sets reminders, and if you want, it calls you. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.6 | P00 | `cumpar`: phone on a pedestal, the price tag keeps rising | What makes an AI assistant / so *expensive?* |
| 3.9–9.6 | P13 | `banda`: emails pass through Fulger | _Fulger:_ email. Reminders. / _Calls you._ |
| 9.9–12.9 | new | `final` | (price end card) |
| 12.9–15.3 | – | `final` held | – |

Alternative hook (A/B): P15 "We could have made it pricier." (1.6 s).

**Caption:** What makes an AI assistant so expensive? Fulger reads your email, tells you what matters, sets reminders, and if you want, it calls you. $5.99 a month at fulger.app. Voice is Fulger's own.
**Hashtags:** #aiassistant #productivity #lifeadmin #email #fulger

### T15-02 · Paperwork · 13.5 s · Electric Blue
**Voice (`poveste/en/h.mp3`): P00 + P20 + new**
> Why can one official letter ruin your whole day? Today it helps with your paperwork, your email, and your calendar. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.8 | P00 | `h_scrisoare`: the envelope drops, the cloud rolls in | One letter. / *A ruined day.* |
| 4.0–7.8 | P20 | `hub` | _Fulger:_ one photo. / _Plain English._ |
| 8.1–11.1 | new | `final` | (price end card) |
| 11.1–13.5 | – | `final` held | – |

Alternative hook: P03–P04 "Do I have to pay? By when?" (2.2 s).

**Caption:** One official letter can ruin your whole day. Snap a photo and Fulger tells you in plain English what it says, what to do, and by when. It doesn't replace your accountant. $5.99 a month at fulger.app.
**Hashtags:** #paperwork #lifeadmin #adulting #taxseason #fulger

### T15-03 · Forgetting · 14.5 s · Cyber Purple
**Voice (`poveste/en/u.mp3`): P00–P02 + P24 + new**
> How many things did you forget this week? A bill. A birthday. Today it remembers, messages you first, and calls you. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–4.7 | P00–P02 | `u_uitat`: bill, birthday, phone, all fading | How many things / did you *forget?* |
| 5.0–8.9 | P24 | `hub` | _Fulger_ remembers. / Messages first. _Calls you._ |
| 9.1–12.1 | new | `final` | (price end card) |
| 12.1–14.5 | – | `final` held | – |

Alternative hook: P12 "And when you're tired, that's exactly what you forget." (2.9 s).

**Caption:** How many things did you forget this week? Fulger remembers what you tell it, messages you first when there's something to say, and calls you when it really matters. $5.99 a month at fulger.app.
**Hashtags:** #getorganized #reminders #adhdtips #lifeadmin #fulger

Note on #adhdtips: keep it only if the clip makes no health claim (it doesn't). Drop it if the platform flags it as a sensitive interest.

### T15-04 · Evenings · 13.9 s · Fire Orange
**Voice (`poveste/en/s.mp3`): P00 + P20 + new**
> What time does your workday actually end? Today it writes, reads, reminds you, and calls you when it really matters. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.1 | P00 | `s_ora`: the clock races to 6, the CLOSED sign | When does your workday / *actually end?* |
| 3.3–8.2 | P20 | `hub` | _Fulger:_ writes. Reads. / Reminds. _Calls you._ |
| 8.5–11.5 | new | `final`, `linie`: "Take your evenings back." (on screen only) | (price end card) |
| 11.5–13.9 | – | `final` held | – |

Alternative hook: P11–P12 "So you stay up another hour. And another." (2.8 s).

**Caption:** Run a small business and do it all at night, on your phone? Fulger writes like you, reads your business email and tells you what matters. Take your evenings back. $5.99 a month at fulger.app.
**Hashtags:** #smallbusinessowner #smallbiz #entrepreneur #productivitytools #fulger

### T15-05 · Message · 14.4 s · Pure White (with highlight)
**Voice (`poveste/en/m.mp3`): P00 + P10 + P26 + new**
> How many times did you rewrite the same message today? Ten versions, for three lines. We chose to make it write like you. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.6 | P00 | `m_scrie`: type, delete, type | How many times did you / *rewrite it?* |
| 3.9–6.4 | P10 | `m_variante`: the cards fan out | *Ten versions.* / Three lines. |
| 6.6–8.8 | P26 | `alege`: BY THE BOOK fades, LIKE YOU lights up | _Fulger_ writes / _like you._ |
| 9.0–12.0 | new | `final` | (price end card) |
| 12.0–14.4 | – | `final` held | – |

Alternative hook: P15 "And it just sits there, unsent, in your drafts." (3.0 s), then P10, P26 and the price line.

**Caption:** How many times did you rewrite the same message today? Tell Fulger what you mean and get it back ready to send, in your tone. You send it. $5.99 a month at fulger.app.
**Hashtags:** #relatable #communication #worklife #productivity #fulger

### T15-06 · Hands · 14.0 s · Electric Pink
**Voice (`poveste/en/n.mp3`): P00–P01 + P29 + new**
> How much of your day goes by with your hands full? You're cooking. Today it listens, talks, remembers, and calls you. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.1 | P00 | `n_maini`: grocery bags, the phone buzzes | How much of your day / with your hands *full?* |
| 3.3–4.0 | P01 | `n_ocupat` | You're cooking. |
| 4.2–8.3 | P29 | `hub` | _Fulger:_ listens. Talks. / Remembers. _Calls you._ |
| 8.6–11.6 | new | `final` | (price end card) |
| 11.6–14.0 | – | `final` held | – |

Alternative hook: P12 "And later, the thought is gone." (1.9 s).

**Caption:** Hands full right when you remember the thing? With Fulger you just talk: send a voice message, and you can listen to the answer too. $5.99 a month at fulger.app.
**Hashtags:** #momlife #busymom #voicenotes #getorganized #fulger

### T15-07 · Morning · 13.2 s · Neon Green
**Voice (`poveste/en/i.mp3`): P00 + P28 + new**
> What's the first thing you do in the morning? Today it reads your email, knows your calendar, and messages you first. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–2.7 | P00 | `i_trezit`: alarm, window, phone | First thing / *in the morning?* |
| 3.0–7.6 | P28 | `hub` | _Fulger:_ email. Calendar. / _Messages first._ |
| 7.8–10.8 | new | `final` | (price end card) |
| 10.8–13.2 | – | `final` held | – |

Alternative hook: P06 "You look for what matters today, among a hundred things that don't." (3.8 s).

**Caption:** What's the first thing you do in the morning? Ask Fulger "what do I have today?" and get a short answer from your email and calendar. $5.99 a month at fulger.app.
**Hashtags:** #morningroutine #productivity #calendar #lifeadmin #fulger

---

## B. 30-second cut-downs

### T30-01 · Drum · 28.7 s · Neon Green
**Voice (`poveste/en/d.mp3`): P00, P03–P05, P08, P13, P21 + new**
> What makes an AI assistant so expensive? And yes, their assistants are genuinely good. It's just that a lot of people don't want to pay twenty dollars a month. That's where Fulger started. Just what helps you. It reads your email, tells you what matters, sets reminders, and if you want, it calls you. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.6 | P00 | `cumpar` | What makes an AI assistant / so *expensive?* |
| 3.9–10.7 | P03–P04 | `raft`: the person sees the price and goes grey | Good. *But pricey.* |
| 10.8–12.4 | P05 | `oras`: the city at night | That's where _Fulger_ started. |
| 12.7–14.4 | P08 | `esenta`: the bolt from the app | _Just what helps._ |
| 14.6–20.4 | P13 | `banda` | Email. Reminders. / _Calls you._ |
| 20.6–23.1 | P21 | `oameni` → `final` | Part of _the story._ |
| 23.3–26.3 | new | `final` | (price end card) |
| 26.3–28.7 | – | `final` held | – |

**Check before running.** P04 implies a price comparison ("twenty dollars a month"). Confirm the current US price of the big assistants' paid tiers on the day the ad goes live. If it has changed, use the 15 s version instead.

**Caption:** What makes an AI assistant so expensive? Fulger skips the fancy offices and big ad budgets. It reads your email, sets reminders, and calls you when it matters. $5.99 a month at fulger.app.
**Hashtags:** #aiassistant #aitools #productivity #techtok #fulger

### T30-02 · Paperwork · 27.7 s · Electric Blue
**Voice (`poveste/en/h.mp3`): P00, P03–P04, P11–P12, P16–P17, P22 + new**
> Why can one official letter ruin your whole day? Do I have to pay? By when? That's where Fulger started. We wanted anyone to be able to snap a photo of a letter and find out right away, in plain English, what it says. It doesn't replace your accountant. But it tells you when you actually need one. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.8 | P00 | `h_scrisoare` | One letter. / *A ruined day.* |
| 4.0–6.2 | P03–P04 | `h_intrebari` | *Do I pay?* / By when? |
| 6.4–7.8 | P11 | `pornit`: the city at night, the real bolt, windows light up | That's where _Fulger_ started. |
| 8.2–14.7 | P12 | `h_dorit` | One photo. _Plain English._ |
| 15.0–19.5 | P16–P17 | `h_contabil` | Not your accountant. / _Tells you when._ |
| 19.7–22.0 | P22 | `parte`: a row of people, you appear too | Part of _the story._ |
| 22.3–25.3 | new | `final` | (price end card) |
| 25.3–27.7 | – | `final` held | – |

**Caption:** Do I have to pay? By when? Snap a photo of the letter and Fulger tells you in plain English what it says and what to do. It doesn't replace your accountant, but it tells you when you need one. $5.99 a month at fulger.app.
**Hashtags:** #paperwork #irs #taxseason #adulting #fulger

### T30-03 · Forgetting · 29.3 s · Cyber Purple
**Voice (`poveste/en/u.mp3`): P00–P02, P06, P11–P12, P14–P15, P19, P26 + new**
> How many things did you forget this week? A bill. A birthday. So you make lists. It's just that you have to remember to open them. And when you're tired, that's exactly what you forget. That's where Fulger started. We asked ourselves: what if the assistant did the remembering, instead of you? And when it really matters, it calls you. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–4.7 | P00–P02 | `u_uitat` | How many things / did you *forget?* |
| 5.0–6.1 | P06 | `u_liste` | Lists. Notes. Alarms. |
| 6.3–8.7 | P11 | `u_bune` | Good. / *But you open them.* |
| 8.9–11.8 | P12 | `u_obosit` | Tired. *Forgotten.* |
| 12.1–13.8 | P14 | `pornit` | That's where _Fulger_ started. |
| 14.0–18.2 | P15 | `u_intrebat` | What if _it_ remembered? |
| 18.4–21.0 | P19 | `u_suna` | When it matters, _it calls._ |
| 21.3–23.6 | P26 | `parte` | Part of _the story._ |
| 23.9–26.9 | new | `final` | (price end card) |
| 26.9–29.3 | – | `final` held | – |

**Caption:** Lists and alarms help, but you have to remember to open them. Fulger remembers what you tell it, messages you first, and calls you when it really matters. $5.99 a month at fulger.app.
**Hashtags:** #getorganized #reminders #lifeadmin #productivityhacks #fulger

### T30-04 · Evenings · 30.1 s · Fire Orange
**Voice (`poveste/en/s.mp3`): P00–P02, P06–P07, P13, P20, P22 + new**
> What time does your workday actually end? You close up at six. Then come the emails. When you run a small business, you're the boss, the assistant, and the bookkeeper. And you do it all at night, tired, on your phone. That's where Fulger started. Today it writes, reads, reminds you, and calls you when it really matters. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–4.8 | P00–P01 | `s_ora` | When does your workday / *actually end?* |
| 5.1–6.6 | P02 | `s_mesaje` | Emails. Quotes. / *Invoices.* |
| 6.8–11.2 | P06 | `s_firma` | Boss. Assistant. Bookkeeper. |
| 11.4–14.9 | P07 | `s_seara` | At night. Tired. / *On your phone.* |
| 15.2–16.7 | P13 | `pornit` | That's where _Fulger_ started. |
| 16.9–21.8 | P20 | `hub` | Writes. Reads. Reminds. / _Calls you._ |
| 22.0–24.4 | P22 | `parte` | Part of _the story._ |
| 24.7–27.7 | new | `final`, `linie`: "Take your evenings back." | (price end card) |
| 27.7–30.1 | – | `final` held | – |

**Caption:** Boss, assistant and bookkeeper, at night, on your phone? Fulger writes like you, reads your business email, reminds you of due dates, and calls you when it matters. $5.99 a month at fulger.app.
**Hashtags:** #smallbusinessowner #smallbusinesstips #entrepreneur #worklifebalance #fulger

### T30-05 · Message · 28.8 s · Pure White (with highlight)
**Voice (`poveste/en/m.mp3`): P00–P03, P10, P18–P20, P26, P29 + new**
> How many times did you rewrite the same message today? One to your landlord. One to the bank. One to a client who hasn't paid. Ten versions, for three lines. That's where Fulger started. We wanted you to just say what you mean, and get the message back, ready to send. In your tone. We chose to make it write like you. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–3.6 | P00 | `m_scrie` | How many times did you / *rewrite it?* |
| 3.9–8.2 | P01–P03 | `m_cui` | Landlord. Bank. / *A client.* |
| 8.5–11.0 | P10 | `m_variante` | *Ten versions.* / Three lines. |
| 11.2–12.7 | P18 | `pornit` | That's where _Fulger_ started. |
| 12.9–18.2 | P19–P20 | `m_dorit` | Say what you mean. / _Ready to send._ |
| 18.4–20.6 | P26 | `alege` | We chose: / _like you._ |
| 20.8–23.2 | P29 | `parte` | Part of _the story._ |
| 23.4–26.4 | new | `final` | (price end card) |
| 26.4–28.8 | – | `final` held | – |

**Caption:** To your landlord, to the bank, to a client who hasn't paid. Say what you mean and get the message back ready to send, in your tone. You hit send. $5.99 a month at fulger.app.
**Hashtags:** #relatable #communication #smallbiz #productivity #fulger

### T30-06 · Hands · 28.7 s · Electric Pink
**Voice (`poveste/en/n.mp3`): P00–P01, P05, P08, P12, P17–P18, P20 + new**
> How much of your day goes by with your hands full? You're cooking. And right then, a thought hits you: I need to call the mechanic. But on your phone, everything has to be typed. And later, the thought is gone. That's where Fulger started. We wanted a helper you could simply talk to. You send it a voice message, and it understands. Five ninety-nine a month, on fulger dot app.

This version drops P31 ("If you want to be part of the story, try it.") to stay under 30 s. The timeline below matches that.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–4.0 | P00–P01 | `n_maini` → `n_ocupat` | How much of your day / with your hands *full?* |
| 4.2–8.2 | P05 | `n_gand` (nobody behind a wheel) | A thought: / *The mechanic.* |
| 8.4–11.1 | P08 | `n_tasta` | Everything gets *typed.* |
| 11.4–13.3 | P12 | `n_incolo` | Later. / *The thought is gone.* |
| 13.5–15.2 | P17 | `pornit` | That's where _Fulger_ started. |
| 15.2–17.8 | P18 | `n_dorit` | Just _talk._ |
| 18.0–20.7 | P20 | `n_asculta` | It listens. / _It understands._ |
| 20.9–23.9 | new | `final` | (price end card) |
| 23.9–26.3 | – | `final` held | – |

Alternative: keep P31 at 20.9–23.1, move the price line to 23.3–26.3, and end at 28.7 s.

**Caption:** Cooking, hands full, and that's exactly when you remember. Send Fulger a voice message and it understands. $5.99 a month at fulger.app.
**Hashtags:** #momlife #busymom #voicenotes #parenting #fulger

### T30-07 · Morning · 29.5 s · Neon Green
**Voice (`poveste/en/i.mp3`): P00, P02–P04, P07, P18–P19, P21, P23, P30 + new**
> What's the first thing you do in the morning? Emails. Notifications. Your calendar. And something still slips by. That's where Fulger started. We wanted you to ask just one thing in the morning: what do I have today? So first we connected it to your email and your calendar. And when it has something to tell you, to message you first. If you want to be part of the story, try it. Five ninety-nine a month, on fulger dot app.

| Seconds | Voice | Scene | Top title |
|---|---|---|---|
| 0.4–2.7 | P00 | `i_trezit` | First thing / *in the morning?* |
| 3.0–5.8 | P02–P04 | `i_notif` | Emails. Notifications. / Calendar. |
| 6.0–8.0 | P07 | `i_scapa` | *Something slips by.* |
| 8.3–9.9 | P18 | `pornit` | That's where _Fulger_ started. |
| 10.0–14.4 | P19 | `i_dorit` | One question: / _What do I have today?_ |
| 14.6–17.7 | P21 | `i_legat` | Email. _Calendar._ |
| 18.0–21.3 | P23 | `i_primul` | Something to say? / _It messages first._ |
| 21.5–23.8 | P30 | `parte` | Part of _the story._ |
| 24.1–27.1 | new | `final` | (price end card) |
| 27.1–29.5 | – | `final` held | – |

**Caption:** Emails, notifications, your calendar, and something still slips by. Ask Fulger "what do I have today?" and get a short answer. $5.99 a month at fulger.app.
**Hashtags:** #morningroutine #productivitytips #calendar #lifeadmin #fulger

---

## C. 6-second bumpers (no price)

Same structure for all:
- **0–0.4 s:** the hook scene appears.
- **0.4 s – end of the hook line:** the hook voice line, with the top title.
- **End of the hook line – 6.0 s:** a card with no price: bolt, FULGER, one line, fulger.app.

Because they show no price, these are the only EN clips that could run before USD checkout is live (for awareness only). Still check that the landing page shows the price an English-speaking visitor will actually pay.

| Code | Clip (theme) | Voice (seconds) | Top title | Card line | Caption |
|---|---|---|---|---|---|
| B6-01 | Drum (green) | P00 "What makes an AI assistant so expensive?" (0.4–3.6) | What makes an AI assistant / so *expensive?* | Email. Reminders. _Calls you._ | What makes an AI assistant so expensive? fulger.app |
| B6-02 | Paperwork (blue) | P03–P04 "Do I have to pay? By when?" (0.4–2.6) | *Do I pay?* / By when? | One photo. _Plain English._ | A confusing letter? One photo, plain English. fulger.app |
| B6-03 | Forgetting (purple) | P00 "How many things did you forget this week?" (0.4–2.6) | How many things / did you *forget?* | _It remembers for you._ | How many things did you forget this week? fulger.app |
| B6-04 | Evenings (orange) | P00 "What time does your workday actually end?" (0.4–3.1) | When does your workday / *actually end?* | _Take your evenings back._ | When does your workday actually end? fulger.app |
| B6-05 | Message (white) | P00 "How many times did you rewrite the same message today?" (0.4–3.6) | How many times did you *rewrite it?* | Writes _like you._ | How many times did you rewrite it today? fulger.app |
| B6-06 | Hands (pink) | P00 "How much of your day goes by with your hands full?" (0.4–3.1) | Hands *full?* | You talk. / _It remembers._ | Hands full? Just talk. fulger.app |
| B6-07 | Morning (green) | P00 "What's the first thing you do in the morning?" (0.4–2.7) | First thing / *in the morning?* | What do I have today? _In short._ | First thing in the morning? fulger.app |

---

## D. Series "In Plain English": 7 episodes

Same structure for all:
- **0–3 s, hook.** A small top label: "IN PLAIN ENGLISH · ep. N".
- **The steps.** The step number is big, at the top; the drawing is in the middle; the title has 4 words at most.
- **Fulger.** It only shows up at the end.
- **End card.** Bolt, FULGER, "Save this for when you need it.", fulger.app.

The paid version uses the same card plus "$5.99 A MONTH". The voice has no price, so the episodes can run organically right away.

Seconds are estimated from word count (Nick: about 2.95 words a second) and get fixed after generation.

### EP-01 · The IRS letter · ~40 s · Electric Blue
**Voice (new, Nick):**
> Got a letter from the IRS? Don't panic. Look for three things. One: the notice number, in the top or bottom right corner. It tells you what kind of letter it is. Two: what they're asking for, and by when. Write the date down. Three: what to do if you disagree. Most notices tell you how to respond. And the IRS usually starts with a letter in the mail, not a text. Still not sure? Snap a photo, and Fulger explains it in plain English, and offers to set a reminder. For big decisions, talk to your tax pro.

| Seconds | Drawing | Top title |
|---|---|---|
| 0–3 | an envelope drops on the table (reuses `h_scrisoare`, no IRS logo) | A letter from *the IRS?* |
| 3–5 | the envelope opens | Look for _three things._ |
| 5–11 | the page; the top-right corner lights up, "CP__" (generic) | 1. The _notice number._ |
| 11–16 | the amount and date lines light up; a small calendar | 2. What. _By when._ |
| 16–22 | the bottom block lights up, arrow to "how to respond" | 3. Disagree? / _It says how._ |
| 22–26 | a mailbox; a phone with a text, crossed out | Mail first. *Not a text.* |
| 26–34 | the phone takes the photo; Fulger's bubble with 3 lines; "Set a reminder?" (`chat` scene) | One photo. _Plain English._ |
| 34–38 | two silhouettes: the person and a tax pro | Big decisions: _your tax pro._ |
| 38–41 | end card | IN PLAIN ENGLISH · ep. 1 |

**Sources:** IRS, "Understanding your IRS notice or letter" (notice number location; how to respond) and IRS guidance on how the IRS contacts taxpayers (mostly by mail). Both are listed in the plan. No dollar amounts or deadlines in the voice.
**Caption:** Got a letter from the IRS? Look for three things: the notice number, what they're asking for and by when, and what to do if you disagree. Still not sure? A photo to Fulger and it explains it in plain English. For big decisions, talk to your tax pro. Save this for when you need it. fulger.app
**Hashtags:** #irs #taxseason #personalfinance #adulting #fulger

### EP-02 · The electric bill · ~38 s · Fire Orange
**Voice (new, Nick):**
> Your electric bill came in higher than you expected? Check three lines. One: the billing period. Count the days. It might be longer than usual. Two: the meter reading. It should say if it's actual or estimated. If it's estimated, you can usually send in your real reading. Three: the due date. Set a reminder a few days before, not on the day. And if you don't feel like doing the math, snap a photo. Fulger tells you what it says, how much you owe, and by when.

| Seconds | Drawing | Top title |
|---|---|---|
| 0–4 | the bill, the total grows | The bill came in *higher?* |
| 4–6 | three lines on the bill | Three _lines._ |
| 6–12 | "BILLING PERIOD" row; a calendar counting days | 1. _Billing period._ |
| 12–21 | a meter (new drawing); "ESTIMATED" flips to "ACTUAL" | 2. Actual or *estimated?* |
| 21–27 | "DUE DATE" row; the bell rings 3 days early | 3. Due date. / _Remind early._ |
| 27–35 | photo of the bill in chat; Fulger's bubble: total, due date | One photo. _The short version._ |
| 35–38 | end card | IN PLAIN ENGLISH · ep. 2 |

No utility names and no real amounts on screen.
**Caption:** Electric bill higher than you expected? Check the billing period, the meter reading (actual or estimated) and the due date. Don't feel like doing the math? A photo to Fulger. Save this for when you need it. fulger.app
**Hashtags:** #personalfinance #bills #budgeting #lifeadmin #fulger

### EP-03 · The lease · ~42 s · Electric Pink
**Voice (new, Nick):**
> About to sign a lease? Read four things first. One: how long, and how you get out early. How much notice you have to give. Two: the security deposit. How much, and when you get it back. Three: who pays for what. Utilities, repairs, internet. Four: if and when the rent can go up. And on move-in day, take photos of every room. Want a second opinion? Snap the pages about money and moving out. Fulger tells you what they say, and what looks like it works against you. It's not a lawyer. But it tells you what to ask before you sign.

| Seconds | Drawing | Top title |
|---|---|---|
| 0–3 | a lease and a pen, a key above (new drawing: house with key) | Signing a *lease?* |
| 3–5 | four empty boxes (`pasi4` scene) | Four _things._ |
| 5–11 | a door, a calendar with "30 days?" | 1. How long. / _How you leave._ |
| 11–16 | a piggy bank labelled "DEPOSIT" | 2. The deposit. / _When it's back._ |
| 16–21 | three tags: UTILITIES, REPAIRS, INTERNET | 3. Who pays _what._ |
| 21–25 | an arrow up on "RENT" | 4. Can it *go up?* |
| 25–28 | a camera, rooms one by one | Move-in day: _photos._ |
| 28–36 | pages photographed in chat; Fulger's bubble with one line flagged | A second _opinion._ |
| 36–40 | a lawyer silhouette, kept subtle | Not a lawyer. / _What to ask._ |
| 40–42 | end card | IN PLAIN ENGLISH · ep. 3 |

**Note:** Fulger allows 5 photos a day (Fulger Pro: 30), which is why the voice says "the pages about money and moving out", not "the whole lease".
**Caption:** Before you sign a lease: how long and how you get out, the deposit, who pays for what, and whether the rent can go up. Fulger isn't a lawyer, but it tells you what to ask before you sign. Save this for when you need it. fulger.app
**Hashtags:** #renting #apartmenthunting #firstapartment #adulting #fulger

### EP-04 · The client who hasn't paid · ~35 s · Pure White (with highlight)
**Voice (new, Nick):**
> A client hasn't paid, and you don't know how to say it? Four parts, in this order. One: a normal hello. Two: the facts, no blame. The invoice, the amount, the due date. Three: what you need, with a clear date. Say, by Friday. Four: an open door. If something's wrong, they can tell you. No apologizing, no threats. If the words won't come, tell Fulger what you mean. You get the message back, ready to send, in your tone. You read it, and you send it.

| Seconds | Drawing | Top title |
|---|---|---|
| 0–3 | an empty message, blinking cursor | A client *hasn't paid?* |
| 3–5 | four empty lines | Four _parts._ |
| 5–8 | line 1 types: "Hi there," | 1. _Hello._ |
| 8–13 | line 2: INVOICE · AMOUNT · DUE DATE (tags) | 2. The facts. / _No blame._ |
| 13–18 | line 3: "by Friday" lights up | 3. What you need. / _A date._ |
| 18–22 | line 4: a door ajar | 4. An open _door._ |
| 22–25 | "SORRY" and "THREATS" struck through | *No apologizing.* *No threats.* |
| 25–31 | chat: a short ask, then Fulger's ready-to-send draft | _Ready to send._ Your tone. |
| 31–33 | a thumb taps "Send" in the person's own mail app | _You_ send it. |
| 33–35 | end card | IN PLAIN ENGLISH · ep. 4 |

**Note:** Fulger does not send emails, so the last frame shows the person sending.
**Caption:** Client hasn't paid? Four parts: a normal hello, the facts with no blame, what you need with a clear date, and an open door. If the words won't come, Fulger drafts it in your tone. Save this for when you need it. fulger.app
**Hashtags:** #selfemployed #smallbusinesstips #invoicing #communication #fulger

### EP-05 · Stop missing deadlines · ~35 s · Cyber Purple
**Voice (new, Nick):**
> How do you stop missing deadlines? Three rules. One: write it down the moment you hear about it, not tonight. Two: set the reminder a few days before, not on the day. Three: keep it all in one place, not on five sticky notes. Car registration. Insurance renewal. A bill. An appointment. With Fulger, you just say: remind me on the twentieth at nine about my registration. And on the twentieth at nine, it messages you. You can set reminders up to sixty days ahead.

| Seconds | Drawing | Top title |
|---|---|---|
| 0–3 | a calendar; one day turns red | Stop *missing* deadlines. |
| 3–5 | three boxes (`pasi3`) | Three _rules._ |
| 5–10 | a hand writes right away | 1. Write it _now._ |
| 10–15 | the bell rings days before the marked date | 2. Remind _early._ |
| 15–19 | five sticky notes gather into one place | 3. One _place._ |
| 19–22 | tags: REGISTRATION, INSURANCE, BILL, APPOINTMENT; the car is **parked** | Registration. Insurance. Bills. |
| 22–28 | chat: "Remind me on the 20th at 9 about my registration." → Fulger: "Done." | Say it _once._ |
| 28–31 | the notification lands on the 20th, 9:00 AM | On the 20th at 9: _it messages you._ |
| 31–33 | tag "UP TO 60 DAYS AHEAD" | Up to _60 days_ ahead. |
| 33–35 | end card | IN PLAIN ENGLISH · ep. 5 |

**Verified in code:** `MAX_MEMENTO_ZILE = 60`. The car is only shown parked; nobody drives with a phone.
**Caption:** Three rules to stop missing deadlines: write it down the moment you hear it, remind yourself a few days early, keep it all in one place. With Fulger, say it once. Save this for when you need it. fulger.app
**Hashtags:** #getorganized #timemanagement #reminders #lifeadmin #fulger

### EP-06 · A calmer morning starts the night before · ~33 s · Neon Green
**Voice (new, Nick):**
> Want a calmer morning? Set it up the night before, in a few minutes. One: check your calendar for tomorrow. Two: pick one thing that really has to get done. Just one. Three: put what you need for it where you can grab it. Papers, charger, keys. If your calendar is connected to Fulger, just ask: what do I have tomorrow? It gives you the short version, straight from your calendar. And if something's early, ask it to remind you. The rest can wait.

| Seconds | Drawing | Top title |
|---|---|---|
| 0–3 | a window at night, a lamp | A _calmer_ morning? |
| 3–6 | the clock shows evening | The night _before._ |
| 6–10 | the calendar on tomorrow | 1. _The calendar._ |
| 10–15 | in a list, one row stays lit | 2. Just _one thing._ |
| 15–19 | papers, charger and keys line up by the door | 3. Ready _now._ |
| 19–27 | chat: "What do I have tomorrow?" → Fulger's short bubble (reuses `i_dorit`) | "What do I have _tomorrow?_" |
| 27–30 | the bell | It _reminds you._ |
| 30–32 | the pile fades (reuses `i_restul`) | The rest can _wait._ |
| 32–34 | end card | IN PLAIN ENGLISH · ep. 6 |

**Note:** we never promise an automatic morning summary. "What do I have tomorrow?" is a question you ask, after connecting Google Calendar in Connections.
**Caption:** A calmer morning starts the night before: check tomorrow's calendar, pick one thing that matters, set out what you need. If your calendar is connected, just ask Fulger "what do I have tomorrow?" Save this for when you need it. fulger.app
**Hashtags:** #morningroutine #eveningroutine #productivitytips #getorganized #fulger

### EP-07 · The package text · ~42 s · Electric Blue
**Voice (new, Nick):** in the voice text, write 7726 as "seven seven two six" and the website as "ReportFraud dot FTC dot gov".
> Got a text that your package is stuck, and you need to pay a small fee? Here are three signs it's a scam. A link you don't recognize. A rush: today, or you lose the package. And a small payment, with your card details. Don't tap the link. Check your package in the carrier's app, or on a site you type in yourself. Never share a code you got by text. If you already entered your card, call your bank first. Not sure? Take a screenshot and show it to Fulger. It tells you what looks suspicious. You can forward scam texts to 7726, and report them at ReportFraud dot FTC dot gov.

| Seconds | Drawing | Top title |
|---|---|---|
| 0–4 | a phone with a text: "Your package is on hold. Pay the fee: [link]" (no company name) | Package *on hold?* |
| 4–6 | three boxes | Three *scam signs.* |
| 6–9 | the link glows red, letters swapped | 1. A *weird link.* |
| 9–12 | an hourglass, "TODAY" | 2. *A rush.* |
| 12–15 | a card and "$0.99" (a drawing, not a real company's fee) | 3. A *small fee.* |
| 15–18 | a finger stops above the link; red line | Don't tap. |
| 18–23 | a generic carrier-app icon, an address typed by hand | Check _yourself._ |
| 23–26 | a 6-digit code, covered | The code: _nobody._ |
| 26–29 | a phone to the bank | Entered your card? / _Call your bank._ |
| 29–36 | the screenshot in chat; Fulger flags the link and the rush | One screenshot. _Fulger tells you._ |
| 36–40 | big tags: "7726" and "ReportFraud.ftc.gov" | Forward to _7726._ |
| 40–42 | end card | IN PLAIN ENGLISH · ep. 7 |

**Sources:** FTC consumer advice on package-delivery text scams and on forwarding spam texts to 7726 (SPAM); ReportFraud.ftc.gov. Both are listed in the plan. No carrier names.
**Caption:** A text says your package is on hold and you need to pay a small fee? Three scam signs: a link you don't recognize, a rush, and a small payment with your card. Don't tap. Forward it to 7726 and report it at ReportFraud.ftc.gov. Save this and send it to someone you love. fulger.app
**Hashtags:** #scamalert #textscam #fraudprevention #staysafe #fulger

---

## E. Feature demos (15–20 s)

Same structure for all:
- **0–1.5 s:** the phone with the app; a finger taps, no voice.
- **Middle:** voice plus chat bubbles on the phone (`chat` scene).
- **End:** the price in the voice, then the price end card.

Voice is new (Nick), in a single take that includes the price line. App labels are the English UI strings from `src/lib/dictionar-en.ts` (Connections, Your style › Learns how you talk).

### DM-01 · Photo of a letter · ~15 s · Electric Blue
**Voice:**
> Snap a photo of a letter. Fulger tells you in plain English what it is, what you need to do, and by when. Then it asks: want me to set a reminder? Five ninety-nine a month, on fulger dot app.

| Seconds | On screen | Top title |
|---|---|---|
| 0–1.5 | a finger taps the photo button beside the text box | – |
| 1.5–3 | a photographed letter lands in the chat | One _photo._ |
| 3–8 | Fulger's bubble, 3 lines: WHAT IT IS · WHAT TO DO · BY WHEN | What. What to do. / _By when._ |
| 8–11 | the bubble "Want me to set a reminder?" with its button | _Reminder?_ |
| 11–14 | price end card | – |
| 14–16.5 | card held | – |

The Photos scenes from the in-progress EN story "photos-en" can be reused here.
**Caption:** Snap a photo of a letter and Fulger tells you in plain English what it is, what to do and by when, then offers to set a reminder. $5.99 a month at fulger.app.
**Hashtags:** #paperwork #lifeadmin #aiassistant #productivityapp #fulger

### DM-02 · Voice message · ~15 s · Electric Pink
**Voice:**
> Hands full? Tap the mic and just talk. Fulger understands you and answers. And you can listen to the answer, in its own voice. Five ninety-nine a month, on fulger dot app.

| Seconds | On screen | Top title |
|---|---|---|
| 0–1.5 | a finger taps the mic | – |
| 1.5–5 | the waveform, then the voice message in chat | Tap. _Talk._ |
| 5–8 | Fulger's reply bubble | It _understands._ |
| 8–11 | the listen button, Fulger's waveform | Listen _back._ |
| 11–16 | price end card | – |

**Caption:** Hands full? Tap the mic and talk. Fulger understands and answers, and you can listen to the reply. $5.99 a month at fulger.app.
**Hashtags:** #voicenotes #busymom #aiassistant #getorganized #fulger

### DM-03 · Reminder · ~15 s · Cyber Purple
**Voice:**
> Say it once: remind me Thursday at eight to call the mechanic. Thursday at eight, it messages you. With a notification on your phone. Five ninety-nine a month, on fulger dot app.

| Seconds | On screen | Top title |
|---|---|---|
| 0–1.5 | the text box, typing | – |
| 1.5–5 | bubble: "Remind me Thursday at 8 to call the mechanic." → Fulger: "Done." | Say it _once._ |
| 5–9 | the clock spins to Thursday 8:00 AM; the notification arrives | Thursday at 8: _it messages you._ |
| 9–11 | the notification on the lock screen | With a _notification._ |
| 11–16 | price end card | – |

**Caption:** Tell Fulger "remind me Thursday at 8 to call the mechanic" once, and Thursday at 8 it messages you, with a notification. $5.99 a month at fulger.app.
**Hashtags:** #reminders #getorganized #productivity #lifeadmin #fulger

### DM-04 · Email (read-only) · ~15 s · Fire Orange
**Voice:**
> Connect your email once, in Connections. Then ask: anything important? Fulger gives you the short version. It just reads. It never sends or deletes anything. Five ninety-nine a month, on fulger dot app.

| Seconds | On screen | Top title |
|---|---|---|
| 0–1.5 | menu › Connections › email, toggled on | – |
| 1.5–4 | the "Connected" check | Connect _once._ |
| 4–8 | bubble: "Anything important?" → a short 2-line answer | Anything _important?_ |
| 8–12 | "send" and "delete" icons struck through | _Just reads._ |
| 12–16 | price end card | – |

The `ib_*` scenes from the in-progress EN story "Inbox" can be reused here.
**Caption:** Connect your email once in Connections, then ask Fulger if there's anything important. It just reads: it never sends or deletes anything. $5.99 a month at fulger.app.
**Hashtags:** #inboxzero #email #productivitytools #lifeadmin #fulger

### DM-05 · Writes like you · ~14 s · Pure White (with highlight)
**Voice:**
> Say what you mean. Get the message back, ready to send. And the more you talk, the more it sounds like you. Five ninety-nine a month, on fulger dot app.

| Seconds | On screen | Top title |
|---|---|---|
| 0–1.5 | the text box | – |
| 1.5–4 | the person's short bubble: "tell my landlord I'll pay monday" | Say _what you mean._ |
| 4–7 | Fulger's bubble with the ready message | _Ready to send._ |
| 7–10 | panel Your style › Learns how you talk, toggled on | Sounds like _you._ |
| 10–15 | price end card | – |

**Caption:** Say what you mean and get the message back ready to send. With "Learns how you talk" on, it sounds more like you over time. $5.99 a month at fulger.app.
**Hashtags:** #communication #relatable #productivity #aiassistant #fulger

### DM-06 · Calls and Chogni · ~15 s · Electric Blue
**Voice:**
> Tap the phone at the top and talk to Fulger, like a phone call. And if you let it, it calls you too, when it's really worth it. Five ninety-nine a month, on fulger dot app.

| Seconds | On screen | Top title |
|---|---|---|
| 0–1.5 | a finger taps the phone button at the top | – |
| 1.5–6 | the call screen, waveform | Talk, _like a call._ |
| 6–10 | "Fulger is calling" screen | When it matters, _it calls._ |
| 10–12 | small line under the title: "With Chogni on: at most once a day, 9 AM to 9 PM." | – |
| 12–16 | price end card | – |

**Verified in code:** Chogni calls only with your permission, at most once a day, between 9 and 21 (9 AM to 9 PM). Fulger allows 5 calls a day; Pro has no daily cap.
**Caption:** Tap the phone at the top and talk to Fulger like a call. If you let it, it calls you too, when it's worth it. $5.99 a month at fulger.app.
**Hashtags:** #aiassistant #productivityapp #lifeadmin #techtok #fulger

### DM-07 · Fulger or Fulger Pro · ~22 s · Neon Green
**Voice:**
> Fulger or Fulger Pro? Fulger is for every day. Fulger Pro thinks longer before it answers, for decisions, money, and work. And it has more room: thirty photos a day instead of five, and five conversations instead of two. Fulger, five ninety-nine. Fulger Pro, fifteen ninety-nine. A month, on fulger dot app.

| Seconds | On screen | Top title |
|---|---|---|
| 0–2 | two cards: FULGER and FULGER PRO (as on the plans page) | Fulger or _Fulger Pro?_ |
| 2–4 | the FULGER card lights up | Fulger: _every day._ |
| 4–9 | the PRO card lights up, with the spark | Pro: thinks _longer._ |
| 9–15 | two columns: PHOTOS A DAY 5 / 30, CONVERSATIONS 2 / 5 | More _room._ |
| 15–20 | two-price end card: FULGER $5.99 · FULGER PRO $15.99 / A MONTH | – |
| 20–22.5 | card held | – |

**Verified in code:** `poze.ts` (5 / 30), `identitate.ts` (2 / 5 conversations), `fulger.ts` (Pro uses a higher reasoning effort). We don't say "more accurate" and never name a model.
**Caption:** Fulger is for every day. Fulger Pro thinks longer before it answers and has more room: 30 photos a day instead of 5, 5 conversations instead of 2. Fulger $5.99, Fulger Pro $15.99 a month at fulger.app.
**Hashtags:** #aiassistant #productivitytools #smallbusinessowner #fulger #fulgerpro

---

## F. Launch-week clip (instead of U-01)

The Romanian U-01 ("launch price ends January 31") has **no English version**: the US prices are fixed, so there is no deadline to announce.

When USD checkout goes live, use T15-01 (Drum) with the redone end card as the launch post, and pin T30-02 (Paperwork) to the profile.

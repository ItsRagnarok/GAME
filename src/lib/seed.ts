// Date demonstrative pentru o firmă fictivă de instalații. Toate datele sunt
// calculate față de momentul pornirii, ca demo-ul să arate mereu „azi”.
import { TIME_ZONE, dayKey } from "./format";
import type { Snapshot } from "./types";

function offsetMinutes(at: Date): number {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    timeZoneName: "shortOffset",
  })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = part?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** Momentul (ISO) pentru ziua de azi + `days`, la ora dată, ora României. */
export function atLocal(days: number, hour: number, minute = 0, now = new Date()): string {
  const [y, mo, d] = dayKey(new Date(now.getTime() + days * 86_400_000))
    .split("-")
    .map(Number);
  const guess = Date.UTC(y, mo - 1, d, hour, minute);
  return new Date(guess - offsetMinutes(new Date(guess)) * 60_000).toISOString();
}

const hoursAgo = (h: number, now: Date) =>
  new Date(now.getTime() - h * 3_600_000).toISOString();

export function buildSeed(newId: () => string, now = new Date()): Snapshot {
  const id = {
    popescu: newId(),
    ionescu: newId(),
    dumitru: newId(),
    stan: newId(),
    cafenea: newId(),
    gradinita: newId(),
    marin: newId(),
    radu: newId(),
  };
  const at = (days: number, h: number, m = 0) => atLocal(days, h, m, now);

  const clients: Snapshot["clients"] = [
    { id: id.popescu, name: "Maria Popescu", kind: "persoana", phone: "+40 722 418 305", email: "maria.popescu@example.ro", address: "Str. Fizicienilor 12, ap. 4", city: "București", notes: "Preferă să fie sunată după ora 17.", created_at: at(-60, 10) },
    { id: id.ionescu, name: "Andrei Ionescu", kind: "persoana", phone: "+40 744 902 117", email: null, address: "Bd. Iuliu Maniu 7", city: "București", notes: null, created_at: at(-30, 12) },
    { id: id.dumitru, name: "Elena Dumitru", kind: "persoana", phone: "+40 733 551 820", email: "elena.d@example.ro", address: "Str. Lânăriei 21", city: "București", notes: "Are un câine mare, să sune la poartă.", created_at: at(-14, 9) },
    { id: id.stan, name: "Gheorghe Stan", kind: "persoana", phone: "+40 765 330 442", email: null, address: "Str. Pădurii 3", city: "Voluntari", notes: null, created_at: at(-90, 15) },
    { id: id.cafenea, name: "Cafeneaua Boabe SRL", kind: "firma", phone: "+40 721 004 990", email: "office@boabe.example.ro", address: "Calea Victoriei 88", city: "București", notes: "Contact: Ioana (administrator). Lucrări doar înainte de 8:00.", created_at: at(-120, 11) },
    { id: id.gradinita, name: "Grădinița Soare Mic", kind: "firma", phone: "+40 731 228 664", email: "contact@soaremic.example.ro", address: "Str. Teiului 15", city: "Otopeni", notes: "Contract de mentenanță trimestrial.", created_at: at(-200, 10) },
    { id: id.marin, name: "Cristian Marin", kind: "persoana", phone: "+40 757 812 093", email: "cristi.marin@example.ro", address: "Aleea Brățării 2, bl. B4", city: "București", notes: null, created_at: at(-3, 18) },
    { id: id.radu, name: "Ioana Radu", kind: "persoana", phone: "+40 729 645 118", email: null, address: "Str. Mihai Bravu 140", city: "București", notes: null, created_at: hoursAgo(5, now) },
  ];

  const job = {
    tablou: newId(),
    boiler: newId(),
    prize: newId(),
    centrala: newId(),
    cafenea: newId(),
    gradinita: newId(),
    scurgere: newId(),
    radu: newId(),
    marin: newId(),
    stan: newId(),
  };

  const jobs: Snapshot["jobs"] = [
    { id: job.tablou, client_id: id.popescu, title: "Înlocuire tablou electric", description: "Tablou vechi cu siguranțe fuzibile, de înlocuit cu tablou nou cu disjunctoare și protecție diferențială.", category: "electrica", status: "programata", scheduled_at: at(0, 9), address: "Str. Fizicienilor 12, ap. 4, București", technician: "Andrei", estimate_ron: 2400, created_at: at(-10, 10), updated_at: at(-2, 14) },
    { id: job.boiler, client_id: id.dumitru, title: "Montaj boiler electric 80 L", description: "Boiler nou cumpărat de client, montaj în baie cu racorduri noi.", category: "sanitara", status: "programata", scheduled_at: at(0, 14, 30), address: "Str. Lânăriei 21, București", technician: "Mihai", estimate_ron: 650, created_at: at(-6, 11), updated_at: at(-1, 9) },
    { id: job.prize, client_id: id.ionescu, title: "Prize suplimentare în bucătărie", description: "3 prize noi pe circuit separat pentru cuptor și mașina de spălat vase.", category: "electrica", status: "programata", scheduled_at: at(1, 10), address: "Bd. Iuliu Maniu 7, București", technician: "Andrei", estimate_ron: 900, created_at: at(-5, 16), updated_at: at(-5, 16) },
    { id: job.centrala, client_id: id.stan, title: "Revizie centrală termică", description: "Revizie anuală obligatorie, verificare ISCIR.", category: "termica", status: "in_lucru", scheduled_at: at(-1, 11), address: "Str. Pădurii 3, Voluntari", technician: "Mihai", estimate_ron: 350, created_at: at(-12, 9), updated_at: at(-1, 13) },
    { id: job.cafenea, client_id: id.cafenea, title: "Iluminat LED în sala principală", description: "Înlocuire 24 de spoturi cu LED și montaj variator.", category: "electrica", status: "finalizata", scheduled_at: at(-9, 7), address: "Calea Victoriei 88, București", technician: "Andrei", estimate_ron: 4200, created_at: at(-25, 10), updated_at: at(-8, 12) },
    { id: job.gradinita, client_id: id.gradinita, title: "Mentenanță trimestrială instalații", description: "Verificare tablou, prize, centrală și robinete conform contractului.", category: "mentenanta", status: "finalizata", scheduled_at: at(-20, 8), address: "Str. Teiului 15, Otopeni", technician: "Mihai", estimate_ron: 1500, created_at: at(-40, 9), updated_at: at(-20, 15) },
    { id: job.scurgere, client_id: id.popescu, title: "Desfundare scurgere chiuvetă", description: "Intervenție rapidă, finalizată.", category: "sanitara", status: "finalizata", scheduled_at: at(-30, 18), address: "Str. Fizicienilor 12, ap. 4, București", technician: "Mihai", estimate_ron: 250, created_at: at(-31, 9), updated_at: at(-30, 19) },
    { id: job.radu, client_id: id.radu, title: "Siguranța sare când pornește mașina de spălat", description: "Clienta scrie pe WhatsApp că sare siguranța din baie de fiecare dată când pornește mașina de spălat. Vrea pe cineva săptămâna asta.", category: "electrica", status: "cerere_noua", scheduled_at: null, address: "Str. Mihai Bravu 140, București", technician: null, estimate_ron: null, created_at: hoursAgo(5, now), updated_at: hoursAgo(5, now) },
    { id: job.marin, client_id: id.marin, title: "Ofertă instalație încălzire în pardoseală", description: "Apartament 2 camere, vrea ofertă pentru încălzire în pardoseală în baie și bucătărie.", category: "termica", status: "cerere_noua", scheduled_at: null, address: "Aleea Brățării 2, bl. B4, București", technician: null, estimate_ron: null, created_at: at(-3, 18), updated_at: at(-3, 18) },
    { id: job.stan, client_id: id.stan, title: "Robinet care picură în bucătărie", description: "Înlocuire cartuș baterie.", category: "sanitara", status: "anulata", scheduled_at: null, address: "Str. Pădurii 3, Voluntari", technician: null, estimate_ron: 150, created_at: at(-15, 10), updated_at: at(-13, 10) },
  ];

  const inv = {
    cafenea: newId(),
    gradinita: newId(),
    scurgere: newId(),
    centralaVeche: newId(),
    avans: newId(),
  };

  const invoices: Snapshot["invoices"] = [
    { id: inv.cafenea, number: "ID-2026-118", client_id: id.cafenea, job_id: job.cafenea, amount_ron: 4200, issued_at: at(-8, 13), due_at: at(-1, 23, 59), paid_at: null },
    { id: inv.gradinita, number: "ID-2026-112", client_id: id.gradinita, job_id: job.gradinita, amount_ron: 1500, issued_at: at(-20, 16), due_at: at(-6, 23, 59), paid_at: null },
    { id: inv.scurgere, number: "ID-2026-104", client_id: id.popescu, job_id: job.scurgere, amount_ron: 250, issued_at: at(-30, 19), due_at: at(-23, 23, 59), paid_at: at(-25, 10) },
    { id: inv.centralaVeche, number: "ID-2026-097", client_id: id.stan, job_id: null, amount_ron: 380, issued_at: at(-45, 12), due_at: at(-31, 23, 59), paid_at: null },
    { id: inv.avans, number: "ID-2026-121", client_id: id.popescu, job_id: job.tablou, amount_ron: 1200, issued_at: at(-2, 14), due_at: at(5, 23, 59), paid_at: null },
  ];

  const drafts: Snapshot["drafts"] = [
    {
      id: newId(),
      client_id: id.gradinita,
      job_id: job.gradinita,
      invoice_id: inv.gradinita,
      channel: "email",
      body:
        "Bună ziua,\n\nVă reamintim că factura ID-2026-112, în valoare de 1.500 lei, pentru mentenanța trimestrială a depășit scadența cu 6 zile. Dacă ați efectuat deja plata, vă rugăm să ignorați acest mesaj.\n\nVă mulțumim,\nInstalații Demo",
      reason: "Factura ID-2026-112 este restantă de 6 zile.",
      status: "in_asteptare",
      created_by: "asistent",
      created_at: hoursAgo(2, now),
      decided_at: null,
    },
    {
      id: newId(),
      client_id: id.ionescu,
      job_id: job.prize,
      invoice_id: null,
      channel: "whatsapp",
      body:
        "Bună ziua, domnule Ionescu! Vă confirmăm vizita de mâine la ora 10:00 pentru prizele din bucătărie. Vine colegul Andrei. Vă rugăm să ne spuneți dacă ora nu mai e potrivită.",
      reason: "Lucrarea de mâine nu a fost confirmată cu clientul.",
      status: "in_asteptare",
      created_by: "asistent",
      created_at: hoursAgo(1, now),
      decided_at: null,
    },
  ];

  const activity: Snapshot["activity"] = [
    { id: newId(), kind: "cerere_noua", text: "Cerere nouă pe WhatsApp de la Ioana Radu: sare siguranța la pornirea mașinii de spălat.", client_id: id.radu, created_at: hoursAgo(5, now) },
    { id: newId(), kind: "mesaj_primit", text: "Elena Dumitru a confirmat montajul boilerului de azi, 14:30.", client_id: id.dumitru, created_at: hoursAgo(14, now) },
    { id: newId(), kind: "lucrare_actualizata", text: "Mihai a marcat revizia centralei la Gheorghe Stan ca „în lucru”: lipsește o garnitură, revine mâine.", client_id: id.stan, created_at: hoursAgo(20, now) },
    { id: newId(), kind: "plata_primita", text: "Plată primită: 250 lei de la Maria Popescu (ID-2026-104).", client_id: id.popescu, created_at: at(-25, 10) },
  ];

  const routines: Snapshot["routines"] = [
    { id: newId(), title: "Facturi restante", instruction: "Verifică facturile neplătite trecute de scadență și pregătește câte un memento politicos pentru fiecare client care nu are deja unul în așteptare.", schedule: "Luni, 08:00", enabled: true, last_run_at: null, last_result: null, created_at: at(-60, 9) },
    { id: newId(), title: "Confirmări pentru mâine", instruction: "Pentru fiecare lucrare programată mâine, pregătește un mesaj de confirmare pe WhatsApp către client, cu ora și numele tehnicianului.", schedule: "Zilnic, 17:00", enabled: true, last_run_at: at(-1, 17), last_result: null, created_at: at(-60, 9) },
    { id: newId(), title: "Cereri fără răspuns", instruction: "Găsește cererile noi mai vechi de o zi care nu sunt programate și pregătește un răspuns către client prin care propunem două intervale de vizită.", schedule: "Zilnic, 09:00", enabled: false, last_run_at: null, last_result: null, created_at: at(-10, 9) },
  ];

  return { clients, jobs, invoices, drafts, activity, routines };
}

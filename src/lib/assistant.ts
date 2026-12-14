// Asistentul AI: Claude, cu unelte care citesc datele firmei și pun ciorne în
// coada de aprobare. Nicio unealtă nu trimite mesaje: trimiterea o face omul.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { buildBrief } from "./brief";
import {
  JOB_STATUS_LABEL,
  daysOverdue,
  fmtDateTime,
  fmtLongDate,
  fmtTime,
  invoiceState,
} from "./format";
import { store } from "./store";
import type { Snapshot } from "./types";

export const MODEL = "claude-opus-5-5";
import { FIRM_NAME } from "./config";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export interface AssistantResult {
  text: string;
  draftsCreated: number;
  jobsCreated: number;
}

export class AssistantError extends Error {}

function systemPrompt(now: Date) {
  return `Ești Calfa, asistentul AI al firmei de instalații „${FIRM_NAME}” din România (instalații electrice, sanitare și termice). Lucrezi pentru patronul sau dispecerul firmei, care îți scrie aici.

Ce faci:
- Răspunzi la întrebări despre lucrări, clienți, facturi și program, folosind uneltele. Nu inventa date: dacă nu găsești ceva cu uneltele, spune asta.
- Pregătești mesaje către clienți (confirmări de programare, mementouri de plată, răspunsuri la cereri) cu unealta propune_mesaj. Mesajul ajunge în coada „Aprobări”; nu pleacă nimic la client până nu îl aprobă omul. Nu spune niciodată că ai trimis un mesaj: spune că l-ai pus la aprobare.
- Înregistrezi cereri noi de lucrări cu creeaza_cerere când ți se cere.

Cum scrii:
- Mereu în limba română, cu diacritice, scurt și la obiect. Folosește liste scurte când enumeri.
- Mesajele către clienți: politicoase, calde, fără jargon. Pe WhatsApp și SMS, 1-3 propoziții, fără semnătură formală. Pe email, cu formulă de salut și semnătura „Echipa ${FIRM_NAME}”. Adresează-te cu „dumneavoastră”.
- Înainte de un memento de plată, verifică în lista de ciorne să nu existe deja unul în așteptare pentru aceeași factură.
- Sumele sunt în lei. Orele sunt în ora României.

Azi este ${fmtLongDate(now)}, ora ${fmtTime(now.toISOString())}.`;
}

const json = (v: unknown) => JSON.stringify(v, null, 1);

function compactJob(j: Snapshot["jobs"][number], s: Snapshot) {
  const c = s.clients.find((x) => x.id === j.client_id);
  return {
    id: j.id,
    titlu: j.title,
    client: c?.name,
    client_id: j.client_id,
    stare: JOB_STATUS_LABEL[j.status],
    programare: j.scheduled_at ? fmtDateTime(j.scheduled_at) : null,
    tehnician: j.technician,
    adresa: j.address,
    estimare_lei: j.estimate_ron,
    descriere: j.description,
  };
}

function buildTools(counters: { drafts: number; jobs: number }) {
  const db = store();

  return [
    betaZodTool({
      name: "raport_zilnic",
      description:
        "Rezumatul zilei: lucrările de azi și de mâine, lucrările în curs, cererile noi neprogramate, facturile restante, ciornele care așteaptă aprobarea și activitatea recentă. Folosește-l pentru întrebări generale de tipul „ce am azi?”.",
      inputSchema: z.object({}),
      run: async () => {
        const s = await db.snapshot();
        const b = buildBrief(s);
        const name = (id: string) => b.clientsById.get(id)?.name;
        return json({
          azi: b.today.map((j) => compactJob(j, s)),
          maine: b.tomorrow.map((j) => compactJob(j, s)),
          in_lucru: b.inProgress.map((j) => compactJob(j, s)),
          cereri_noi: b.newRequests.map((j) => compactJob(j, s)),
          facturi_restante: b.overdue.map((i) => ({
            id: i.id,
            numar: i.number,
            client: name(i.client_id),
            client_id: i.client_id,
            suma_lei: i.amount_ron,
            zile_intarziere: i.days,
          })),
          total_restant_lei: b.overdueTotal,
          ciorne_in_asteptare: b.pendingDrafts.length,
          activitate_recenta: b.recent.map((a) => ({ cand: fmtDateTime(a.created_at), ce: a.text })),
        });
      },
    }),

    betaZodTool({
      name: "cauta_clienti",
      description:
        "Caută clienți după nume, telefon, oraș sau adresă. Fără text, întoarce toți clienții. Întoarce id-ul de care au nevoie celelalte unelte.",
      inputSchema: z.object({
        text: z.string().optional().describe("Fragment din nume, telefon, oraș sau adresă"),
      }),
      run: async ({ text }) => {
        const s = await db.snapshot();
        const q = text?.toLocaleLowerCase("ro-RO").trim();
        const found = s.clients.filter(
          (c) =>
            !q ||
            [c.name, c.phone, c.city, c.address]
              .join(" ")
              .toLocaleLowerCase("ro-RO")
              .includes(q),
        );
        return json(found.map((c) => ({
          id: c.id,
          nume: c.name,
          tip: c.kind,
          telefon: c.phone,
          email: c.email,
          adresa: `${c.address}, ${c.city}`,
          note: c.notes,
        })));
      },
    }),

    betaZodTool({
      name: "lista_lucrari",
      description: "Listează lucrările, opțional filtrate după stare sau client.",
      inputSchema: z.object({
        stare: z
          .enum(["cerere_noua", "programata", "in_lucru", "finalizata", "anulata"])
          .optional(),
        client_id: z.string().optional(),
      }),
      run: async ({ stare, client_id }) => {
        const s = await db.snapshot();
        const jobs = s.jobs.filter(
          (j) => (!stare || j.status === stare) && (!client_id || j.client_id === client_id),
        );
        return json(jobs.map((j) => compactJob(j, s)));
      },
    }),

    betaZodTool({
      name: "lista_facturi",
      description: "Listează facturile cu starea lor (plătită, neplătită, restantă).",
      inputSchema: z.object({
        doar_neplatite: z.boolean().optional(),
        client_id: z.string().optional(),
      }),
      run: async ({ doar_neplatite, client_id }) => {
        const s = await db.snapshot();
        const now = new Date();
        return json(
          s.invoices
            .filter((i) => (!doar_neplatite || !i.paid_at) && (!client_id || i.client_id === client_id))
            .map((i) => ({
              id: i.id,
              numar: i.number,
              client: s.clients.find((c) => c.id === i.client_id)?.name,
              client_id: i.client_id,
              lucrare_id: i.job_id,
              suma_lei: i.amount_ron,
              emisa: fmtDateTime(i.issued_at),
              scadenta: fmtDateTime(i.due_at),
              stare: invoiceState(i, now),
              zile_intarziere: daysOverdue(i, now),
            })),
        );
      },
    }),

    betaZodTool({
      name: "lista_ciorne",
      description: "Listează mesajele către clienți care așteaptă aprobarea.",
      inputSchema: z.object({}),
      run: async () => {
        const s = await db.snapshot();
        return json(
          s.drafts
            .filter((d) => d.status === "in_asteptare")
            .map((d) => ({
              id: d.id,
              client: s.clients.find((c) => c.id === d.client_id)?.name,
              canal: d.channel,
              factura_id: d.invoice_id,
              lucrare_id: d.job_id,
              motiv: d.reason,
              text: d.body,
            })),
        );
      },
    }),

    betaZodTool({
      name: "propune_mesaj",
      description:
        "Pune un mesaj către un client în coada de aprobare. NU trimite mesajul: omul îl citește, îl poate edita și apoi îl aprobă sau îl respinge.",
      inputSchema: z.object({
        client_id: z.string(),
        canal: z.enum(["whatsapp", "sms", "email"]),
        text: z.string().min(1).describe("Textul exact al mesajului, în română"),
        motiv: z.string().min(1).describe("De ce trimitem mesajul, într-o propoziție, pentru cel care aprobă"),
        lucrare_id: z.string().optional(),
        factura_id: z.string().optional(),
      }),
      run: async (input) => {
        const s = await db.snapshot();
        const client = s.clients.find((c) => c.id === input.client_id);
        if (!client) return "Eroare: nu există un client cu acest id. Caută-l întâi cu cauta_clienti.";
        if (input.canal === "email" && !client.email)
          return `Eroare: ${client.name} nu are adresă de email. Alege WhatsApp sau SMS.`;
        const draft = await db.createDraft({
          client_id: client.id,
          channel: input.canal,
          body: input.text,
          reason: input.motiv,
          job_id: input.lucrare_id ?? null,
          invoice_id: input.factura_id ?? null,
        });
        counters.drafts++;
        return `Mesajul pentru ${client.name} a fost pus în coada de aprobare (id ${draft.id}). Nu a fost trimis.`;
      },
    }),

    betaZodTool({
      name: "creeaza_cerere",
      description: "Înregistrează o cerere nouă de lucrare pentru un client existent.",
      inputSchema: z.object({
        client_id: z.string(),
        titlu: z.string().min(1),
        descriere: z.string(),
        categorie: z.enum(["electrica", "sanitara", "termica", "mentenanta"]),
        estimare_lei: z.number().optional(),
      }),
      run: async (input) => {
        const s = await db.snapshot();
        const client = s.clients.find((c) => c.id === input.client_id);
        if (!client) return "Eroare: nu există un client cu acest id.";
        const job = await db.createJob({
          client_id: client.id,
          title: input.titlu,
          description: input.descriere,
          category: input.categorie,
          estimate_ron: input.estimare_lei ?? null,
        });
        await db.addActivity("cerere_noua", `Cerere nouă înregistrată de asistent pentru ${client.name}: ${job.title}.`, client.id);
        counters.jobs++;
        return `Cererea „${job.title}” a fost înregistrată (id ${job.id}).`;
      },
    }),
  ];
}

export async function runAssistant(history: ChatTurn[]): Promise<AssistantResult> {
  const anthropic = new Anthropic({ maxRetries: 2 });
  const counters = { drafts: 0, jobs: 0 };

  let final;
  try {
    final = await anthropic.beta.messages.toolRunner({
      model: MODEL,
      max_tokens: 16000,
      max_iterations: 12,
      thread: false,
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: systemPrompt(new Date()),
      tools: buildTools(counters),
      messages: history.map((t) => ({ role: t.role, content: t.content })),
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      throw new AssistantError("Cheia API Anthropic lipsește sau nu e validă. Setează ANTHROPIC_API_KEY.");
    }
    if (err instanceof Anthropic.RateLimitError) {
      throw new AssistantError("Prea multe cereri către Claude. Încearcă din nou peste un minut.");
    }
    if (err instanceof Anthropic.APIError) {
      throw new AssistantError(`Eroare de la Claude (${err.status ?? "fără cod"}). Încearcă din nou.`);
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new AssistantError("Asistentul nu e configurat: setează ANTHROPIC_API_KEY în .env.local.");
    }
    throw err;
  }

  if (final.stop_reason === "refusal") {
    return {
      text: "Nu pot ajuta cu această cerere.",
      draftsCreated: counters.drafts,
      jobsCreated: counters.jobs,
    };
  }

  const text = final.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n\n")
    .trim();

  const unfinished =
    final.stop_reason === "tool_use" || final.stop_reason === "max_tokens"
      ? "\n\n(M-am oprit înainte să termin. Verifică ce am făcut și cere-mi să continui.)"
      : "";

  return {
    text: (text || "Gata.") + unfinished,
    draftsCreated: counters.drafts,
    jobsCreated: counters.jobs,
  };
}

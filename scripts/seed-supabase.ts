// Încarcă datele demo în Supabase (doar dacă tabelul de clienți e gol).
// Rulare: npm run seed:supabase  (citește SUPABASE_URL și SUPABASE_SERVICE_ROLE_KEY din .env.local)
import { createClient } from "@supabase/supabase-js";
import { buildSeed } from "../src/lib/seed";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Lipsesc SUPABASE_URL sau SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });

const { count, error } = await db.from("clients").select("id", { count: "exact", head: true });
if (error) throw error;
if (count) {
  console.log(`Baza are deja ${count} clienți; nu încarc nimic.`);
  process.exit(0);
}

const seed = buildSeed(() => crypto.randomUUID());
for (const table of ["clients", "jobs", "invoices", "drafts", "activity", "routines"] as const) {
  const { error: e } = await db.from(table).insert(seed[table] as unknown as Record<string, unknown>[]);
  if (e) throw new Error(`${table}: ${e.message}`);
  console.log(`✓ ${table}: ${seed[table].length}`);
}

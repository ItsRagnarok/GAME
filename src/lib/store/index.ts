import "server-only";
import { connection } from "next/server";
import type { Store } from "../types";
import { memoryStore } from "./memory";
import { supabaseStore } from "./supabase";

export const hasSupabase = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Alege Supabase dacă e configurat, altfel modul demo din memorie. */
export function store(): Store {
  return hasSupabase() ? supabaseStore : memoryStore;
}

/**
 * Citire pentru pagini: așteaptă o cerere reală, ca datele să nu fie
 * „înghețate” la build (Cache Components prerandează tot ce e sincron).
 */
export async function readSnapshot() {
  await connection();
  return store().snapshot();
}

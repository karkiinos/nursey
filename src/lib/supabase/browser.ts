"use client";
import { createBrowserClient } from "@supabase/ssr";

export const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

let client: ReturnType<typeof createBrowserClient> | null = null;

/** Supabase client for the browser (login, sign-up, password reset). */
export function supabaseBrowser() {
  if (!supabaseConfigured) throw new Error("Accounts aren't set up yet (Supabase keys missing in .env.local).");
  if (!client) {
    client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  }
  return client;
}

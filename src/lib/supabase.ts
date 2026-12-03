import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "./config";

let client: SupabaseClient | null = null;

/** Server-only Supabase client (uses the secret key — never import in client components). */
export function getSupabase(): SupabaseClient {
  // Accept the REST endpoint form too (".../rest/v1/") – the client adds that path itself.
  const url = requireEnv("SUPABASE_URL");
  // Catch the common mistake of pasting the dashboard link instead of the API URL.
  if (
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) &&
    !url.startsWith("http://127.0.0.1")
  ) {
    throw new Error(
      "SUPABASE_URL looks wrong. Use the Project URL (https://<project-ref>.supabase.co) from " +
        "Supabase → Project Settings → Data API, not the dashboard link.",
    );
  }
  client ??= createClient(url, requireEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false },
  });
  return client;
}

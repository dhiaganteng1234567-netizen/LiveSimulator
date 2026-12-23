import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/database";

import { getSupabasePublicConfig } from "@/lib/config";

export function createClient() {
  const config = getSupabasePublicConfig();

  if (!config) {
    throw new Error(
      "Supabase belum dikonfigurasi. Periksa file .env.local."
    );
  }

  return createBrowserClient<Database>(
    config.url,
    config.publishableKey
  );
}

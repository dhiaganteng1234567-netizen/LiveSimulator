import { createServerClient } from "@supabase/ssr";

import { cookies } from "next/headers";

import type { Database } from "@/types/database";

import { getSupabasePublicConfig } from "@/lib/config";

export async function createClient() {
  const config = getSupabasePublicConfig();

  if (!config) {
    throw new Error(
      "Supabase belum dikonfigurasi."
    );
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(
    config.url,
    config.publishableKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },

        setAll(cookiesToSet) {
          try {
            for (const {
              name,
              value,
              options
            } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components tidak dapat menulis cookies.
            // Refresh session ditangani oleh proxy.ts.
          }
        }
      }
    }
  );
}

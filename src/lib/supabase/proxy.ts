import { createServerClient } from "@supabase/ssr";

import {
  NextResponse,
  type NextRequest
} from "next/server";

import type { Database } from "@/types/database";

import { getSupabasePublicConfig } from "@/lib/config";

export async function updateSession(
  request: NextRequest
) {
  const config = getSupabasePublicConfig();

  if (!config) {
    return NextResponse.next({
      request
    });
  }

  let supabaseResponse = NextResponse.next({
    request
  });

  const supabase = createServerClient<Database>(
    config.url,
    config.publishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet, headers) {
          for (const {
            name,
            value
          } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          supabaseResponse = NextResponse.next({
            request
          });

          for (const {
            name,
            value,
            options
          } of cookiesToSet) {
            supabaseResponse.cookies.set(
              name,
              value,
              options
            );
          }

          for (const [key, value] of Object.entries(headers)) {
            supabaseResponse.headers.set(key, value);
          }
        }
      }
    }
  );

  // Memvalidasi klaim dan menjaga session tetap diperbarui.
  // Proteksi halaman permainan akan ditambahkan pada PART 2.

  await supabase.auth.getClaims();

  return supabaseResponse;
}

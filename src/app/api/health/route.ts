import { createClient as createSupabaseClient } from
  "@supabase/supabase-js";

import { NextResponse } from "next/server";

import type { Database } from "@/types/database";

import {
  GAME_NAME,
  GAME_VERSION,
  getSupabasePublicConfig
} from "@/lib/config";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0"
};

export async function GET() {
  const config = getSupabasePublicConfig();

  if (!config) {
    return NextResponse.json(
      {
        status: "not_configured",
        app: GAME_NAME,
        version: GAME_VERSION,
        database: "Not configured",
        message:
          "Konfigurasi Supabase belum tersedia."
      },
      {
        status: 503,
        headers: responseHeaders
      }
    );
  }

  try {
    const supabase = createSupabaseClient<Database>(
      config.url,
      config.publishableKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      }
    );

    const { data, error } = await supabase.rpc(
      "health_check"
    );

    if (error || data !== "ok") {
      return NextResponse.json(
        {
          status: "failed",
          app: GAME_NAME,
          version: GAME_VERSION,
          database: "Unavailable",
          message:
            "Database belum merespons. Periksa konfigurasi dan migration."
        },
        {
          status: 503,
          headers: responseHeaders
        }
      );
    }

    return NextResponse.json(
      {
        status: "connected",
        app: GAME_NAME,
        version: GAME_VERSION,
        database: "Connected",
        message:
          "Koneksi Supabase berhasil."
      },
      {
        status: 200,
        headers: responseHeaders
      }
    );
  } catch {
    return NextResponse.json(
      {
        status: "failed",
        app: GAME_NAME,
        version: GAME_VERSION,
        database: "Unavailable",
        message:
          "Terjadi kesalahan ketika menghubungi Supabase."
      },
      {
        status: 503,
        headers: responseHeaders
      }
    );
  }
}

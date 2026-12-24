import {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
} from "./config.js";

/**
 * Membuat request langsung ke Supabase.
 *
 * Publishable key boleh berada di browser.
 * Access token pengguna hanya ditambahkan ketika tersedia.
 *
 * Jangan pernah memasukkan service_role key ke file frontend.
 */
export async function supabaseRequest(path, options = {}) {
  const {
    accessToken,
    ...requestOptions
  } = options;

  const headers = new Headers(requestOptions.headers || {});

  headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
  headers.set("Accept", "application/json");

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const normalizedPath = path.startsWith("/")
    ? path
    : `/${path}`;

  return fetch(`${SUPABASE_URL}${normalizedPath}`, {
    ...requestOptions,
    headers,
    cache: "no-store"
  });
}

async function readResponse(response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function getErrorMessage(data, fallback) {
  if (typeof data === "string" && data.trim()) {
    return data;
  }

  if (data && typeof data === "object") {
    return (
      data.message ||
      data.msg ||
      data.error_description ||
      data.error ||
      fallback
    );
  }

  return fallback;
}

/**
 * Memeriksa:
 * 1. Supabase Auth API.
 * 2. Supabase Database API dan tabel profiles.
 *
 * Fungsi ini tidak mengubah data database.
 */
export async function checkSupabaseConnection() {
  let authResponse;

  try {
    authResponse = await supabaseRequest("/auth/v1/health", {
      method: "GET"
    });
  } catch (error) {
    return {
      ok: false,
      stage: "network",
      message:
        "Tidak dapat menghubungi Supabase. Periksa koneksi internet.",
      details: error instanceof Error
        ? error.message
        : "Network error"
    };
  }

  const authData = await readResponse(authResponse);

  if (!authResponse.ok) {
    return {
      ok: false,
      stage: "auth",
      message: "Supabase Auth tidak dapat diakses.",
      details: getErrorMessage(
        authData,
        `HTTP ${authResponse.status}`
      )
    };
  }

  let databaseResponse;

  try {
    databaseResponse = await supabaseRequest(
      "/rest/v1/profiles?select=id&limit=1",
      {
        method: "GET"
      }
    );
  } catch (error) {
    return {
      ok: false,
      stage: "database",
      message: "Auth terhubung, tetapi Database tidak dapat diakses.",
      details: error instanceof Error
        ? error.message
        : "Network error"
    };
  }

  const databaseData = await readResponse(databaseResponse);

  if (!databaseResponse.ok) {
    const databaseError = getErrorMessage(
      databaseData,
      `HTTP ${databaseResponse.status}`
    );

    if (databaseResponse.status === 404) {
      return {
        ok: false,
        stage: "migration",
        message:
          "Supabase terhubung, tetapi tabel profiles belum ditemukan.",
        details:
          "Jalankan migration 001_initial_schema.sql di database Supabase."
      };
    }

    return {
      ok: false,
      stage: "database",
      message: "Auth terhubung, tetapi pemeriksaan database gagal.",
      details: databaseError
    };
  }

  return {
    ok: true,
    stage: "complete",
    message: "Supabase Auth dan Database berhasil dihubungi.",
    details: "Tabel public.profiles dapat diakses."
  };
}

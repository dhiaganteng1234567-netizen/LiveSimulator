import {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
} from "./config.js";

const BASE_URL = SUPABASE_URL.replace(/\/+$/, "");

/* ========================================================
   SUPABASE REQUEST
======================================================== */

export async function supabaseRequest(path, options = {}) {
  const {
    accessToken,
    ...requestOptions
  } = options;

  const headers = new Headers(
    requestOptions.headers || {}
  );

  headers.set(
    "apikey",
    SUPABASE_PUBLISHABLE_KEY
  );

  headers.set(
    "Accept",
    "application/json"
  );

  if (accessToken) {
    headers.set(
      "Authorization",
      `Bearer ${accessToken}`
    );
  }

  if (
    requestOptions.body &&
    typeof requestOptions.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  const normalizedPath = path.startsWith("/")
    ? path
    : `/${path}`;

  return fetch(`${BASE_URL}${normalizedPath}`, {
    ...requestOptions,
    headers,
    cache: "no-store"
  });
}

/* ========================================================
   RESPONSE PARSER
======================================================== */

export async function parseSupabaseResponse(response) {
  const raw = await response.text();

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

const SESSION_KEY = "lsm.auth.session.v1";

/* ========================================================
   ERROR HANDLING
======================================================== */

function createAuthError(data, status) {
  const message =
    data?.msg ||
    data?.message ||
    data?.error_description ||
    data?.error ||
    (typeof data === "string" ? data : "") ||
    `Permintaan gagal (HTTP ${status}).`;

  const error = new Error(message);

  error.status = status;
  error.code = data?.code || data?.error_code || null;

  return error;
}

/* ========================================================
   AUTH REQUEST
======================================================== */

async function authRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    accessToken
  } = options;

  const requestOptions = {
    method,
    accessToken
  };

  if (body !== undefined) {
    requestOptions.body = JSON.stringify(body);

    requestOptions.headers = {
      "Content-Type": "application/json"
    };
  }

  let response;

  try {
    response = await supabaseRequest(
      `/auth/v1${path}`,
      requestOptions
    );
  } catch {
    throw new Error(
      "Tidak dapat menghubungi Supabase. Periksa koneksi internet."
    );
  }

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    throw createAuthError(data, response.status);
  }

  return data;
}

/* ========================================================
   SESSION STORAGE
======================================================== */

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);

    if (!raw) return null;

    const session = JSON.parse(raw);

    if (
      !session ||
      typeof session.access_token !== "string" ||
      typeof session.refresh_token !== "string" ||
      typeof session.expires_at !== "number"
    ) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function saveSession(data) {
  if (
    !data ||
    typeof data.access_token !== "string" ||
    typeof data.refresh_token !== "string"
  ) {
    throw new Error(
      "Supabase tidak memberikan sesi login yang valid."
    );
  }

  const expiry = Number(data.expires_at || 0);

  const expiresAt = expiry > 0
    ? (
        expiry < 1000000000000
          ? expiry * 1000
          : expiry
      )
    : Date.now() + Number(data.expires_in || 3600) * 1000;

  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    token_type: data.token_type || "bearer",
    expires_at: expiresAt,
    user: data.user || null
  };

  try {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify(session)
    );
  } catch {
    throw new Error(
      "Browser tidak dapat menyimpan sesi akun."
    );
  }

  return session;
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore unavailable browser storage.
  }
}

/* ========================================================
   REFRESH SESSION
======================================================== */

async function refreshSession(session) {
  const data = await authRequest(
    "/token?grant_type=refresh_token",
    {
      method: "POST",
      body: {
        refresh_token: session.refresh_token
      }
    }
  );

  return saveSession(data);
}

/* ========================================================
   GET CURRENT SESSION
======================================================== */

export async function getCurrentSession() {
  let session = readStoredSession();

  if (!session) return null;

  if (session.expires_at <= Date.now() + 60000) {
    try {
      session = await refreshSession(session);
    } catch (error) {
      if (
        error.status === 400 ||
        error.status === 401 ||
        error.status === 403
      ) {
        clearSession();
        return null;
      }

      throw error;
    }
  }

  try {
    const user = await authRequest("/user", {
      accessToken: session.access_token
    });

    session.user = user;

    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify(session)
    );

    return session;
  } catch (error) {
    if (
      error.status !== 401 &&
      error.status !== 403
    ) {
      throw error;
    }
  }

  try {
    session = await refreshSession(session);

    const user = await authRequest("/user", {
      accessToken: session.access_token
    });

    session.user = user;

    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify(session)
    );

    return session;
  } catch (error) {
    if (
      error.status === 400 ||
      error.status === 401 ||
      error.status === 403
    ) {
      clearSession();
      return null;
    }

    throw error;
  }
}

/* ========================================================
   USERNAME AVAILABILITY
======================================================== */

export async function isUsernameAvailable(username) {
  const normalized = username
    .trim()
    .toLowerCase();

  if (!/^[a-z0-9_]{3,20}$/.test(normalized)) {
    throw new Error(
      "Username harus terdiri dari 3–20 karakter."
    );
  }

  const path =
    `/rest/v1/profiles?select=id&username=eq.${encodeURIComponent(normalized)}&limit=1`;

  let response;

  try {
    response = await supabaseRequest(path, {
      method: "GET"
    });
  } catch {
    throw new Error(
      "Tidak dapat menghubungi database username."
    );
  }

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    throw new Error(
      data?.message ||
      data?.details ||
      `Pemeriksaan username gagal (HTTP ${response.status}).`
    );
  }

  return Array.isArray(data) && data.length === 0;
}

/* ========================================================
   REGISTRATION MODE
======================================================== */

export async function getRegistrationMode() {
  const response = await supabaseRequest("/rest/v1/rpc/get_registration_mode", {
    method: "POST",
    body: "{}"
  });
  const data = await parseSupabaseResponse(response);
  if (!response.ok) {
    throw createAuthError(data, response.status);
  }
  return Boolean(data);
}

/* ========================================================
   REGISTER ACCOUNT
======================================================== */

export async function registerAccount({
  username,
  displayName,
  email,
  password,
  closedBetaCode = ""
}) {
  const normalizedUsername = username
    .trim()
    .toLowerCase();

  const normalizedDisplayName = displayName.trim();

  const normalizedEmail = email
    .trim()
    .toLowerCase();
  const normalizedBetaCode = String(closedBetaCode || "").trim().toUpperCase();

  if (!/^[a-z0-9_]{3,20}$/.test(normalizedUsername)) {
    throw new Error("Format username tidak valid.");
  }

  if (
    normalizedDisplayName.length < 1 ||
    normalizedDisplayName.length > 30
  ) {
    throw new Error(
      "Nama tampilan harus memiliki 1–30 karakter."
    );
  }

  if (!normalizedEmail) {
    throw new Error("Email wajib diisi.");
  }

  const betaResponse = await supabaseRequest("/rest/v1/rpc/validate_closed_beta_code", {
    method: "POST",
    body: JSON.stringify({ p_code: normalizedBetaCode })
  });
  const betaResult = await parseSupabaseResponse(betaResponse);
  if (!betaResponse.ok) {
    throw createAuthError(betaResult, betaResponse.status);
  }
  if (betaResult !== true) {
    throw new Error("CLOSED_BETA_CODE_REQUIRED");
  }

  if (password.length < 8) {
    throw new Error(
      "Kata sandi minimal 8 karakter."
    );
  }

  // Check username before calling Auth.
  const available = await isUsernameAvailable(
    normalizedUsername
  );

  if (!available) {
    throw new Error(
      "USERNAME_ALREADY_EXISTS"
    );
  }

  let data;

  try {
    data = await authRequest("/signup", {
      method: "POST",
      body: {
        email: normalizedEmail,
        password,

        data: {
          username: normalizedUsername,
          display_name: normalizedDisplayName,
          closed_beta_code: normalizedBetaCode
        }
      }
    });
  } catch (error) {
    const message = String(
      error.message || ""
    ).toLowerCase();

    if (
      message.includes("database error saving new user") ||
      message.includes("database error creating new user")
    ) {
      throw new Error(
        "SIGNUP_PROFILE_TRIGGER_ERROR"
      );
    }

    if (
      message.includes("already registered") ||
      message.includes("user already exists")
    ) {
      throw new Error("EMAIL_ALREADY_EXISTS");
    }

    if (
      message.includes("username_already_exists") ||
      message.includes("duplicate key")
    ) {
      throw new Error("USERNAME_ALREADY_EXISTS");
    }

    throw error;
  }

  // With Confirm Email disabled, Supabase must
  // return an access token and refresh token.
  if (
    !data.access_token ||
    !data.refresh_token
  ) {
    throw new Error(
      "EMAIL_CONFIRMATION_STILL_ENABLED"
    );
  }

  const session = saveSession(data);

  // Verify that the automatic profile trigger succeeded.
  try {
    const profilePath =
      `/rest/v1/profiles?select=id,username,display_name&id=eq.${encodeURIComponent(session.user.id)}&limit=1`;

    const response = await supabaseRequest(profilePath, {
      method: "GET",
      accessToken: session.access_token
    });

    const profile = await parseSupabaseResponse(response);

    if (!response.ok) {
      throw new Error("PROFILE_LOOKUP_FAILED");
    }

    if (!Array.isArray(profile) || profile.length !== 1) {
      throw new Error("PROFILE_NOT_CREATED");
    }
  } catch (error) {
    // Keep the account session. Do not automatically
    // retry signup, which could create confusion.
    if (error.message === "PROFILE_NOT_CREATED") {
      throw new Error("PROFILE_NOT_CREATED");
    }

    if (error.message === "PROFILE_LOOKUP_FAILED") {
      throw new Error("PROFILE_LOOKUP_FAILED");
    }

    throw error;
  }

  return session;
}

/* ========================================================
   LOGIN
======================================================== */

export async function loginWithPassword(email, password) {
  const normalizedEmail = email
    .trim()
    .toLowerCase();

  if (!normalizedEmail || !password) {
    throw new Error(
      "Email dan kata sandi wajib diisi."
    );
  }

  const data = await authRequest(
    "/token?grant_type=password",
    {
      method: "POST",
      body: {
        email: normalizedEmail,
        password
      }
    }
  );

  return saveSession(data);
}

/* ========================================================
   LOGOUT
======================================================== */

export async function logout() {
  const session = readStoredSession();

  try {
    if (session?.access_token) {
      await authRequest("/logout", {
        method: "POST",
        accessToken: session.access_token
      });
    }
  } finally {
    clearSession();
  }
}

import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

const SESSION_KEY = "lsm.auth.session.v1";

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

  const response = await supabaseRequest(
    `/auth/v1${path}`,
    requestOptions
  );

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    const error = new Error(
      data?.msg ||
      data?.message ||
      data?.error_description ||
      data?.error ||
      `Permintaan gagal (HTTP ${response.status}).`
    );

    error.status = response.status;
    error.code = data?.code || data?.error_code || null;

    throw error;
  }

  return data;
}

/* ========================================================
   SESSION STORAGE
======================================================== */

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);

    if (!raw) {
      return null;
    }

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
    // Ignore storage errors.
  }
}

/* ========================================================
   REFRESH TOKEN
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
   CURRENT SESSION
======================================================== */

export async function getCurrentSession() {
  let session = readStoredSession();

  if (!session) {
    return null;
  }

  // Refresh before token expiration.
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

  // Ask Supabase to verify the session.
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

  // Try refreshing an expired access token.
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
  const normalizedUsername = username
    .trim()
    .toLowerCase();

  if (!/^[a-z0-9_]{3,20}$/.test(normalizedUsername)) {
    throw new Error("Format username tidak valid.");
  }

  const path =
    `/rest/v1/profiles?select=id&username=eq.${encodeURIComponent(normalizedUsername)}&limit=1`;

  const response = await supabaseRequest(path, {
    method: "GET"
  });

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    throw new Error(
      data?.message ||
      "Tidak dapat memeriksa username."
    );
  }

  return Array.isArray(data) && data.length === 0;
}

/* ========================================================
   REGISTER
======================================================== */

export async function registerAccount({
  username,
  displayName,
  email,
  password
}) {
  const normalizedUsername = username
    .trim()
    .toLowerCase();

  const normalizedDisplayName = displayName.trim();

  const normalizedEmail = email
    .trim()
    .toLowerCase();

  if (!/^[a-z0-9_]{3,20}$/.test(normalizedUsername)) {
    throw new Error(
      "Username harus memiliki 3–20 karakter."
    );
  }

  if (
    normalizedDisplayName.length < 1 ||
    normalizedDisplayName.length > 30
  ) {
    throw new Error(
      "Nama tampilan maksimal 30 karakter."
    );
  }

  if (!normalizedEmail) {
    throw new Error("Email wajib diisi.");
  }

  if (password.length < 8) {
    throw new Error(
      "Kata sandi minimal 8 karakter."
    );
  }

  // Check duplicate username.
  const available = await isUsernameAvailable(
    normalizedUsername
  );

  if (!available) {
    throw new Error(
      "Username sudah digunakan. Silakan pilih username lain."
    );
  }

  // Supabase Auth handles duplicate email accounts.
  const data = await authRequest("/signup", {
    method: "POST",
    body: {
      email: normalizedEmail,
      password,

      data: {
        username: normalizedUsername,
        display_name: normalizedDisplayName
      }
    }
  });

  // Immediate session is required because registration
  // does not use email confirmation or OTP.
  if (
    !data.access_token ||
    !data.refresh_token
  ) {
    throw new Error(
      "Pembuatan akun belum menghasilkan sesi. Pastikan Confirm Email dinonaktifkan pada Supabase."
    );
  }

  return saveSession(data);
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

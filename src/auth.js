import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

const SESSION_KEY = "lsm.auth.session.v1";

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
      `Permintaan gagal: HTTP ${response.status}`
    );

    error.status = response.status;
    error.code = data?.code || data?.error_code || null;

    throw error;
  }

  return data;
}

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
    throw new Error("Supabase tidak mengembalikan sesi yang valid.");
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

  localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  return session;
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore unavailable browser storage.
  }
}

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

export async function getCurrentSession() {
  let session = readStoredSession();

  if (!session) return null;

  if (session.expires_at <= Date.now() + 60000) {
    try {
      session = await refreshSession(session);
    } catch (error) {
      if (error.status === 400 || error.status === 401) {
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

    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    return session;
  } catch (error) {
    if (error.status !== 401 && error.status !== 403) {
      throw error;
    }
  }

  try {
    session = await refreshSession(session);

    const user = await authRequest("/user", {
      accessToken: session.access_token
    });

    session.user = user;

    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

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

export async function isUsernameAvailable(username) {
  const normalized = username.trim().toLowerCase();

  const path =
    `/rest/v1/profiles?select=id&username=eq.${encodeURIComponent(normalized)}&limit=1`;

  const response = await supabaseRequest(path, {
    method: "GET"
  });

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    throw new Error(
      data?.message || "Tidak dapat memeriksa username."
    );
  }

  return Array.isArray(data) && data.length === 0;
}

/**
 * REGISTER
 *
 * CAPTCHA token dikirim ke Supabase Auth.
 * gotrue_meta_security.captcha_token adalah format
 * yang digunakan Supabase Auth API.
 */
export async function registerAccount({
  username,
  displayName,
  email,
  password,
  captchaToken
}) {
  if (!captchaToken) {
    throw new Error("Selesaikan CAPTCHA terlebih dahulu.");
  }

  const normalizedUsername = username.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  const available = await isUsernameAvailable(normalizedUsername);

  if (!available) {
    throw new Error("Username sudah digunakan.");
  }

  const data = await authRequest("/signup", {
    method: "POST",
    body: {
      email: normalizedEmail,
      password,

      data: {
        username: normalizedUsername,
        display_name: displayName.trim()
      },

      gotrue_meta_security: {
        captcha_token: captchaToken
      }
    }
  });

  // Confirm Email harus dimatikan jika ingin signup
  // langsung menghasilkan session tanpa OTP/email link.
  if (!data.access_token || !data.refresh_token) {
    throw new Error(
      "Supabase masih meminta konfirmasi email. Matikan Confirm Email pada pengaturan Email Auth agar akun dapat langsung dibuat tanpa OTP."
    );
  }

  return saveSession(data);
}

/**
 * LOGIN
 *
 * CAPTCHA juga dikirim karena proteksi CAPTCHA
 * Supabase dapat berlaku untuk endpoint login.
 */
export async function loginWithPassword(
  email,
  password,
  captchaToken
) {
  if (!captchaToken) {
    throw new Error("Selesaikan CAPTCHA terlebih dahulu.");
  }

  const data = await authRequest(
    "/token?grant_type=password",
    {
      method: "POST",
      body: {
        email: email.trim().toLowerCase(),
        password,

        gotrue_meta_security: {
          captcha_token: captchaToken
        }
      }
    }
  );

  return saveSession(data);
}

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

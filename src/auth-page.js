import {
  getCurrentSession,
  registerAccount,
  loginWithPassword,
  getRegistrationMode
} from "./auth.js";

import {
  APP_URL,
  ROUTES
} from "./config.js";

const pageType = document.body.dataset.page;

const messageElement = document.querySelector(
  "#auth-message"
);

/* ========================================================
   NAVIGATION
======================================================== */

function navigate(path) {
  window.location.assign(
    new URL(path, APP_URL).toString()
  );
}

/* ========================================================
   NOTICE
======================================================== */

function setNotice(message, type = "error") {
  if (!messageElement) return;

  messageElement.textContent = message;
  messageElement.className = `form-notice notice-${type}`;
  messageElement.hidden = !message;
}

function clearNotice() {
  if (!messageElement) return;

  messageElement.textContent = "";
  messageElement.hidden = true;
  messageElement.className = "form-notice";
}

/* ========================================================
   FRIENDLY ERROR
======================================================== */

function friendlyError(error) {
  const raw = String(error?.message || "");
  const message = raw.toLowerCase();

  if (
    raw === "SIGNUP_PROFILE_TRIGGER_ERROR" ||
    message.includes("database error saving new user") ||
    message.includes("database error creating new user")
  ) {
    return (
      "Database gagal membuat profil akun. " +
      "Perbaiki trigger pendaftaran menggunakan migration " +
      "005_fix_signup_trigger.sql, kemudian coba kembali."
    );
  }

  if (raw === "CLOSED_BETA_CODE_REQUIRED") {
    return "Kode Closed Beta salah atau belum dimasukkan. Periksa kembali kode aksesmu.";
  }

  if (raw === "USERNAME_ALREADY_EXISTS") {
    return "Username sudah digunakan. Gunakan username lain.";
  }

  if (raw === "EMAIL_ALREADY_EXISTS") {
    return "Email sudah digunakan. Silakan login.";
  }

  if (raw === "EMAIL_CONFIRMATION_STILL_ENABLED") {
    return (
      "Confirm Email masih aktif di Supabase. " +
      "Matikan pengaturan tersebut agar pendaftaran tanpa OTP dapat berjalan."
    );
  }

  if (raw === "PROFILE_NOT_CREATED") {
    return (
      "Akun sudah dibuat tetapi profil pemain tidak ditemukan. " +
      "Jangan mendaftar ulang memakai email yang sama. " +
      "Periksa trigger handle_new_user di Supabase."
    );
  }

  if (raw === "PROFILE_LOOKUP_FAILED") {
    return (
      "Akun berhasil dibuat, tetapi pemeriksaan profil gagal. " +
      "Periksa kebijakan SELECT RLS pada tabel profiles."
    );
  }

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "Email atau kata sandi tidak cocok.";
  }

  if (
    message.includes("user already registered") ||
    message.includes("already registered")
  ) {
    return "Email sudah terdaftar. Silakan login.";
  }

  if (
    message.includes("over_request_rate_limit") ||
    message.includes("too many requests")
  ) {
    return "Terlalu banyak percobaan. Tunggu sebelum mencoba lagi.";
  }

  if (message.includes("invalid username")) {
    return "Format username tidak valid.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("networkerror")
  ) {
    return "Koneksi internet bermasalah. Periksa jaringanmu.";
  }

  return raw || "Terjadi kesalahan. Silakan coba kembali.";
}

/* ========================================================
   BUTTON LOADING
======================================================== */

function setLoading(button, loading, normalText) {
  button.disabled = loading;
  button.classList.toggle("is-loading", loading);

  button.textContent = loading
    ? "Memproses..."
    : normalText;
}

/* ========================================================
   SHOW/HIDE PASSWORD
======================================================== */

function bindPasswordToggles() {
  document
    .querySelectorAll("[data-password-toggle]")
    .forEach((button) => {

      button.addEventListener("click", () => {
        const input = document.getElementById(
          button.dataset.passwordToggle
        );

        if (!input) return;

        const show = input.type === "password";

        input.type = show ? "text" : "password";

        button.textContent = show
          ? "Sembunyikan"
          : "Tampilkan";

        button.setAttribute(
          "aria-pressed",
          String(show)
        );

        button.setAttribute(
          "aria-label",
          show
            ? "Sembunyikan kata sandi"
            : "Tampilkan kata sandi"
        );
      });

    });
}

/* ========================================================
   AUTH SESSION REDIRECT
======================================================== */

async function redirectIfLoggedIn() {
  try {
    const session = await getCurrentSession();

    if (session?.user) {
      navigate(ROUTES.home);
      return true;
    }
  } catch {
    // Keep authentication forms available.
  }

  return false;
}

/* ========================================================
   LOGIN
======================================================== */

async function initializeLogin() {
  if (await redirectIfLoggedIn()) {
    return;
  }

  const form = document.querySelector(
    "#login-form"
  );

  const button = document.querySelector(
    "#login-submit"
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();

    if (!form.reportValidity()) return;

    const values = new FormData(form);

    const email = String(
      values.get("email") || ""
    ).trim();

    const password = String(
      values.get("password") || ""
    );

    setLoading(button, true, "Login");

    try {
      await loginWithPassword(email, password);

      setNotice(
        "Login berhasil. Kembali ke halaman utama. Tekan Dashboard untuk masuk.",
        "success"
      );

      navigate(ROUTES.home);

    } catch (error) {
      setNotice(
        friendlyError(error),
        "error"
      );
    } finally {
      setLoading(button, false, "Login →");
    }
  });
}

/* ========================================================
   PASSWORD STRENGTH
======================================================== */

function initializePasswordStrength() {
  const input = document.querySelector(
    "#register-password"
  );

  const container = document.querySelector(
    "#password-strength"
  );

  const label = document.querySelector(
    "#strength-label"
  );

  if (!input || !container || !label) {
    return;
  }

  const bars = container.querySelectorAll(
    ".strength-bars span"
  );

  input.addEventListener("input", () => {
    const password = input.value;

    let score = 0;

    if (password.length >= 8) score++;

    if (
      /[a-z]/.test(password) &&
      /[A-Z]/.test(password)
    ) score++;

    if (/\d/.test(password)) score++;

    if (/[^A-Za-z0-9]/.test(password)) score++;

    bars.forEach((bar, index) => {
      bar.classList.toggle(
        "active",
        index < score
      );
    });

    let strength = "Kekuatan kata sandi";

    if (password.length > 0) {
      if (score <= 1) strength = "Lemah";
      else if (score === 2) strength = "Sedang";
      else if (score === 3) strength = "Baik";
      else strength = "Kuat";
    }

    label.textContent = strength;
  });
}

/* ========================================================
   REGISTER
======================================================== */

async function initializeRegister() {
  if (await redirectIfLoggedIn()) {
    return;
  }

  initializePasswordStrength();

  const form = document.querySelector(
    "#register-form"
  );

  const button = document.querySelector(
    "#register-submit"
  );
  const betaField = document.querySelector("#closed-beta-field");
  const betaInput = document.querySelector("#register-beta-code");
  let closedBeta = true;

  try {
    closedBeta = await getRegistrationMode();
    betaField.hidden = !closedBeta;
    betaInput.required = closedBeta;
  } catch (error) {
    setNotice("Status Closed Beta gagal diperiksa. Pendaftaran dihentikan demi keamanan: " + friendlyError(error));
    button.disabled = true;
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();

    if (!form.reportValidity()) {
      return;
    }

    const values = new FormData(form);

    const username = String(
      values.get("username") || ""
    ).trim().toLowerCase();

    const displayName = String(
      values.get("display_name") || ""
    ).trim();

    const email = String(
      values.get("email") || ""
    ).trim().toLowerCase();

    const password = String(
      values.get("password") || ""
    );

    const confirmation = String(
      values.get("confirm_password") || ""
    );
    const closedBetaCode = String(values.get("closed_beta_code") || "").trim().toUpperCase();

    if (closedBeta && !closedBetaCode) {
      setNotice("Masukkan kode akses Closed Beta.");
      betaInput.focus();
      return;
    }

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setNotice(
        "Username harus terdiri dari 3–20 karakter: huruf kecil, angka, atau underscore."
      );

      return;
    }

    if (
      displayName.length < 1 ||
      displayName.length > 30
    ) {
      setNotice(
        "Nama tampilan harus terdiri dari 1–30 karakter."
      );

      return;
    }

    if (password.length < 8) {
      setNotice(
        "Kata sandi minimal 8 karakter."
      );

      return;
    }

    if (password !== confirmation) {
      setNotice(
        "Konfirmasi kata sandi tidak cocok."
      );

      return;
    }

    setLoading(button, true, "Buat akun");

    try {
      await registerAccount({
        username,
        displayName,
        email,
        password,
        closedBetaCode
      });

      setNotice(
        "Akun berhasil dibuat. Mengarahkan ke dashboard...",
        "success"
      );

      navigate(ROUTES.home);

    } catch (error) {
      setNotice(
        friendlyError(error),
        "error"
      );
    } finally {
      setLoading(button, false, "Buat akun →");
    }
  });
}

/* ========================================================
   INITIALIZATION
======================================================== */

bindPasswordToggles();

if (pageType === "login") {
  initializeLogin();
}

if (pageType === "register") {
  initializeRegister();
}

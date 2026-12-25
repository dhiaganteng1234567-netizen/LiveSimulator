import {
  getCurrentSession,
  registerAccount,
  loginWithPassword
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
   NOTIFICATIONS
======================================================== */

function setNotice(message, type = "error") {
  if (!messageElement) return;

  messageElement.textContent = message;

  messageElement.className =
    `form-notice notice-${type}`;

  messageElement.hidden = !message;
}

function clearNotice() {
  if (!messageElement) return;

  messageElement.textContent = "";
  messageElement.hidden = true;
  messageElement.className = "form-notice";
}

/* ========================================================
   ERROR HANDLING
======================================================== */

function friendlyError(error) {
  const message = String(
    error?.message || ""
  ).toLowerCase();

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "Email atau kata sandi tidak cocok.";
  }

  if (
    message.includes("already registered") ||
    message.includes("user already registered")
  ) {
    return "Email sudah digunakan oleh akun lain.";
  }

  if (
    message.includes("username sudah digunakan")
  ) {
    return "Username sudah digunakan.";
  }

  if (
    message.includes("too many requests") ||
    message.includes("over_request_rate_limit")
  ) {
    return "Terlalu banyak percobaan. Coba kembali nanti.";
  }

  if (
    message.includes("database error saving new user")
  ) {
    return "Pendaftaran gagal. Username mungkin sudah digunakan atau database profil mengalami masalah.";
  }

  if (
    message.includes("email not confirmed")
  ) {
    return "Akun masih memerlukan konfirmasi email di Supabase.";
  }

  if (
    message.includes("password should be") ||
    message.includes("password is too short")
  ) {
    return "Kata sandi belum memenuhi persyaratan.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("networkerror") ||
    message.includes("network request failed")
  ) {
    return "Koneksi internet bermasalah. Coba lagi.";
  }

  return error?.message ||
    "Terjadi kesalahan. Silakan coba kembali.";
}

/* ========================================================
   BUTTON LOADING
======================================================== */

function setLoading(button, loading, normalText) {
  button.disabled = loading;

  button.classList.toggle(
    "is-loading",
    loading
  );

  button.textContent = loading
    ? "Memproses..."
    : normalText;
}

/* ========================================================
   PASSWORD VISIBILITY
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

        input.type = show
          ? "text"
          : "password";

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
   REDIRECT AUTHENTICATED PLAYER
======================================================== */

async function redirectIfLoggedIn() {
  try {
    const session = await getCurrentSession();

    if (session?.user) {
      navigate(ROUTES.dashboard);

      return true;
    }
  } catch {
    // Allow the user to see the login/register form.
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

    if (!form.reportValidity()) {
      return;
    }

    const values = new FormData(form);

    const email = String(
      values.get("email") || ""
    ).trim();

    const password = String(
      values.get("password") || ""
    );

    setLoading(button, true, "Login");

    try {
      await loginWithPassword(
        email,
        password
      );

      setNotice(
        "Login berhasil. Membuka dashboard...",
        "success"
      );

      navigate(ROUTES.dashboard);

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
    ) {
      score++;
    }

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
      if (score <= 1) {
        strength = "Lemah";
      } else if (score === 2) {
        strength = "Sedang";
      } else if (score === 3) {
        strength = "Baik";
      } else {
        strength = "Kuat";
      }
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

    // Username validation.
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setNotice(
        "Username harus terdiri dari 3–20 karakter: huruf kecil, angka, atau underscore."
      );

      return;
    }

    // Display name validation.
    if (
      displayName.length < 1 ||
      displayName.length > 30
    ) {
      setNotice(
        "Nama tampilan harus terdiri dari 1–30 karakter."
      );

      return;
    }

    // Password validation.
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
        password
      });

      setNotice(
        "Akun berhasil dibuat. Membuka pembuatan karakter...",
        "success"
      );

      navigate(ROUTES.characterCreation);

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

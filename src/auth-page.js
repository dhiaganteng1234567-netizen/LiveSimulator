import {
  getCurrentSession,
  registerAccount,
  loginWithPassword
} from "./auth.js";

import {
  APP_URL,
  ROUTES,
  TURNSTILE_SITE_KEY
} from "./config.js";

const pageType = document.body.dataset.page;
const messageElement = document.querySelector("#auth-message");
const captchaStylesheet = document.createElement("link");

captchaStylesheet.rel = "stylesheet";
captchaStylesheet.href = "/src/auth-extra.css";

document.head.appendChild(captchaStylesheet);

function navigate(path) {
  window.location.assign(new URL(path, APP_URL).toString());
}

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

function friendlyError(error) {
  const message = String(error?.message || "").toLowerCase();

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "Email atau kata sandi tidak cocok.";
  }

  if (message.includes("username sudah digunakan")) {
    return "Username sudah digunakan.";
  }

  if (
    message.includes("captcha") ||
    message.includes("turnstile")
  ) {
    return "Pemeriksaan CAPTCHA gagal atau kedaluwarsa. Silakan coba lagi.";
  }

  if (message.includes("email not confirmed")) {
    return "Akun masih membutuhkan konfirmasi email. Periksa pengaturan Supabase.";
  }

  if (message.includes("already registered")) {
    return "Email sudah digunakan. Silakan login.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("networkerror")
  ) {
    return "Koneksi internet bermasalah.";
  }

  return error?.message || "Terjadi kesalahan.";
}

function setLoading(button, loading, normalText) {
  button.disabled = loading;
  button.classList.toggle("is-loading", loading);
  button.textContent = loading ? "Memproses..." : normalText;
}

function bindPasswordToggles() {
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(
        button.dataset.passwordToggle
      );

      if (!input) return;

      const show = input.type === "password";

      input.type = show ? "text" : "password";
      button.textContent = show ? "Sembunyikan" : "Tampilkan";

      button.setAttribute("aria-pressed", String(show));

      button.setAttribute(
        "aria-label",
        show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
      );
    });
  });
}

/**
 * Menunggu Cloudflare Turnstile dimuat.
 */
function waitForTurnstile() {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    function check() {
      if (window.turnstile?.render) {
        window.turnstile.ready(() => resolve(window.turnstile));
        return;
      }

      attempts++;

      if (attempts >= 150) {
        reject(new Error("CAPTCHA tidak dapat dimuat."));
        return;
      }

      setTimeout(check, 100);
    }

    check();
  });
}

/**
 * Membuat satu widget CAPTCHA.
 *
 * Token bersifat sementara dan harus dipakai satu kali.
 */
async function mountCaptcha(containerId, statusId) {
  const container = document.getElementById(containerId);
  const status = document.getElementById(statusId);

  if (!container || !status) {
    throw new Error("Tempat CAPTCHA tidak ditemukan.");
  }

  if (
    !TURNSTILE_SITE_KEY ||
    TURNSTILE_SITE_KEY === "MASUKKAN_SITE_KEY_TURNSTILE"
  ) {
    status.textContent =
      "Sitekey Cloudflare belum dimasukkan ke konfigurasi.";

    throw new Error("Cloudflare Turnstile belum dikonfigurasi.");
  }

  const turnstile = await waitForTurnstile();

  let token = "";

  const widgetId = turnstile.render(container, {
    sitekey: TURNSTILE_SITE_KEY,
    theme: "dark",
    language: "id",
    appearance: "always",

    callback: (newToken) => {
      token = newToken;
      status.textContent = "Pemeriksaan keamanan selesai.";
      status.classList.add("captcha-success");
    },

    "expired-callback": () => {
      token = "";
      status.textContent = "CAPTCHA kedaluwarsa. Periksa kembali.";
      status.classList.remove("captcha-success");
    },

    "error-callback": () => {
      token = "";
      status.textContent = "CAPTCHA mengalami kesalahan. Muat ulang widget.";
      status.classList.remove("captcha-success");
    }
  });

  status.textContent = "Selesaikan pemeriksaan keamanan.";

  return {
    getToken() {
      return token;
    },

    reset() {
      token = "";
      status.textContent = "Selesaikan pemeriksaan keamanan.";
      status.classList.remove("captcha-success");

      turnstile.reset(widgetId);
    }
  };
}

async function redirectIfLoggedIn() {
  try {
    const session = await getCurrentSession();

    if (session?.user) {
      navigate(ROUTES.dashboard);
      return true;
    }
  } catch {
    // Form remains available if network verification fails.
  }

  return false;
}

function initializePasswordStrength() {
  const input = document.querySelector("#register-password");
  const container = document.querySelector("#password-strength");
  const label = document.querySelector("#strength-label");

  if (!input || !container || !label) return;

  const bars = container.querySelectorAll(".strength-bars span");

  input.addEventListener("input", () => {
    const password = input.value;

    let score = 0;

    if (password.length >= 8) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    bars.forEach((bar, index) => {
      bar.classList.toggle("active", index < score);
    });

    let strength = "Kekuatan kata sandi";

    if (password.length) {
      if (score <= 1) strength = "Lemah";
      else if (score === 2) strength = "Sedang";
      else if (score === 3) strength = "Baik";
      else strength = "Kuat";
    }

    label.textContent = strength;
  });
}

async function initializeLogin() {
  if (await redirectIfLoggedIn()) return;

  bindPasswordToggles();

  const form = document.querySelector("#login-form");
  const button = document.querySelector("#login-submit");

  let captcha = null;

  try {
    captcha = await mountCaptcha(
      "login-turnstile",
      "login-captcha-message"
    );
  } catch (error) {
    setNotice(error.message);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();

    if (!form.reportValidity()) return;

    if (!captcha) {
      setNotice("CAPTCHA belum siap. Muat ulang halaman.");
      return;
    }

    const token = captcha.getToken();

    if (!token) {
      setNotice("Selesaikan CAPTCHA sebelum login.");
      return;
    }

    const values = new FormData(form);

    const email = String(values.get("email") || "").trim();
    const password = String(values.get("password") || "");

    setLoading(button, true, "Login");

    try {
      await loginWithPassword(email, password, token);

      setNotice("Login berhasil. Membuka akun...", "success");

      navigate(ROUTES.dashboard);
    } catch (error) {
      setNotice(friendlyError(error));
      captcha.reset();
    } finally {
      setLoading(button, false, "Login →");
    }
  });
}

async function initializeRegister() {
  if (await redirectIfLoggedIn()) return;

  bindPasswordToggles();
  initializePasswordStrength();

  const form = document.querySelector("#register-form");
  const button = document.querySelector("#register-submit");

  let captcha = null;

  try {
    captcha = await mountCaptcha(
      "register-turnstile",
      "register-captcha-message"
    );
  } catch (error) {
    setNotice(error.message);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();

    if (!form.reportValidity()) return;

    if (!captcha) {
      setNotice("CAPTCHA belum siap. Muat ulang halaman.");
      return;
    }

    const token = captcha.getToken();

    if (!token) {
      setNotice("Selesaikan CAPTCHA sebelum membuat akun.");
      return;
    }

    const values = new FormData(form);

    const username = String(values.get("username") || "")
      .trim()
      .toLowerCase();

    const displayName = String(values.get("display_name") || "").trim();

    const email = String(values.get("email") || "")
      .trim()
      .toLowerCase();

    const password = String(values.get("password") || "");

    const confirmation = String(
      values.get("confirm_password") || ""
    );

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setNotice("Format username tidak valid.");
      return;
    }

    if (password.length < 8) {
      setNotice("Kata sandi minimal 8 karakter.");
      return;
    }

    if (password !== confirmation) {
      setNotice("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setLoading(button, true, "Buat akun");

    try {
      await registerAccount({
        username,
        displayName,
        email,
        password,
        captchaToken: token
      });

      setNotice(
        "Akun berhasil dibuat. Mengarahkan ke pembuatan karakter...",
        "success"
      );

      navigate(ROUTES.characterCreation);
    } catch (error) {
      setNotice(friendlyError(error));
      captcha.reset();
    } finally {
      setLoading(button, false, "Buat akun →");
    }
  });
}

bindPasswordToggles();

if (pageType === "login") {
  initializeLogin();
}

if (pageType === "register") {
  initializeRegister();
}

import {
  getCurrentSession,
  registerAccount,
  verifySignupOtp,
  resendSignupOtp,
  loginWithPassword
} from "./auth.js";

import { APP_URL, ROUTES } from "./config.js";

const pageType = document.body.dataset.page;
const messageElement = document.querySelector("#auth-message");

const PENDING_EMAIL_KEY = "lsm.pending-signup-email";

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

function setLoading(button, loading, normalText) {
  button.disabled = loading;
  button.classList.toggle("is-loading", loading);

  button.textContent = loading ? "Memproses..." : normalText;
}

function friendlyError(error) {
  const message = String(error?.message || "").toLowerCase();

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "Email atau kata sandi tidak cocok.";
  }

  if (message.includes("email not confirmed")) {
    return "Email belum diverifikasi. Selesaikan verifikasi akun terlebih dahulu.";
  }

  if (
    message.includes("already registered") ||
    message.includes("already exists")
  ) {
    return "Email mungkin sudah terdaftar. Coba login.";
  }

  if (message.includes("username sudah digunakan")) {
    return "Username sudah digunakan. Pilih username lain.";
  }

  if (message.includes("password should be")) {
    return "Kata sandi belum memenuhi ketentuan Supabase.";
  }

  if (message.includes("email rate limit exceeded")) {
    return "Terlalu banyak permintaan email. Coba lagi nanti.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("networkerror") ||
    message.includes("network request failed")
  ) {
    return "Koneksi internet bermasalah. Periksa jaringanmu.";
  }

  if (message.includes("profiles")) {
    return "Database profil belum siap. Periksa migration Supabase.";
  }

  return error?.message || "Terjadi kesalahan. Silakan coba kembali.";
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

      button.setAttribute(
        "aria-label",
        show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
      );

      button.setAttribute("aria-pressed", String(show));
    });
  });
}

async function redirectIfLoggedIn() {
  try {
    const session = await getCurrentSession();

    if (session?.user) {
      navigate(ROUTES.dashboard);
      return true;
    }
  } catch {
    // Keep the form available when the network is temporarily unavailable.
  }

  return false;
}

async function initializeLogin() {
  if (await redirectIfLoggedIn()) return;

  const form = document.querySelector("#login-form");
  const button = document.querySelector("#login-submit");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();

    if (!form.reportValidity()) return;

    const values = new FormData(form);

    const email = String(values.get("email") || "").trim();
    const password = String(values.get("password") || "");

    setLoading(button, true, "Login");

    try {
      await loginWithPassword(email, password);

      setNotice("Login berhasil. Membuka akun...", "success");

      navigate(ROUTES.dashboard);
    } catch (error) {
      setNotice(friendlyError(error));
    } finally {
      setLoading(button, false, "Login");
    }
  });
}

function showRegisterStep() {
  document.querySelector("#register-form").hidden = false;
  document.querySelector("#otp-step").hidden = true;

  document.querySelector("#register-heading").textContent =
    "Buat akun";

  document.querySelector("#register-description").textContent =
    "Isi informasi akunmu dengan benar.";

  clearNotice();
}

function showOtpStep(email) {
  document.querySelector("#register-form").hidden = true;
  document.querySelector("#otp-step").hidden = false;

  document.querySelector("#register-heading").textContent =
    "Verifikasi email";

  document.querySelector("#register-description").textContent =
    "Selesaikan verifikasi untuk mengaktifkan akun.";

  document.querySelector("#otp-email").textContent = email;

  clearNotice();

  document.querySelector("#otp-code").focus();
}

function calculatePasswordStrength(password) {
  let score = 0;

  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  return score;
}

function initializePasswordStrength() {
  const input = document.querySelector("#register-password");
  const container = document.querySelector("#password-strength");
  const label = document.querySelector("#strength-label");

  if (!input || !container || !label) return;

  const bars = container.querySelectorAll(".strength-bars span");

  input.addEventListener("input", () => {
    const score = calculatePasswordStrength(input.value);

    bars.forEach((bar, index) => {
      bar.classList.toggle("active", index < score);
    });

    let text = "Kekuatan kata sandi";

    if (input.value.length > 0) {
      if (score <= 1) text = "Lemah";
      else if (score === 2) text = "Sedang";
      else if (score === 3) text = "Baik";
      else text = "Kuat";
    }

    label.textContent = text;
  });
}

async function initializeRegister() {
  initializePasswordStrength();

  if (await redirectIfLoggedIn()) return;

  const registerForm = document.querySelector("#register-form");
  const otpForm = document.querySelector("#otp-form");

  const registerButton = document.querySelector("#register-submit");
  const verifyButton = document.querySelector("#verify-submit");
  const resendButton = document.querySelector("#resend-otp");
  const changeEmailButton = document.querySelector("#change-email");

  const pendingEmail = sessionStorage.getItem(PENDING_EMAIL_KEY);

  if (pendingEmail) {
    showOtpStep(pendingEmail);
  }

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();

    if (!registerForm.reportValidity()) return;

    const values = new FormData(registerForm);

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

    setLoading(registerButton, true, "Buat akun");

    try {
      const result = await registerAccount({
        username,
        displayName,
        email,
        password
      });

      if (!result.requiresOtp) {
        setNotice(
          "Email Confirmations belum aktif pada Supabase. Aktifkan verifikasi email agar OTP diwajibkan."
        );
        return;
      }

      sessionStorage.setItem(PENDING_EMAIL_KEY, email);

      showOtpStep(email);

      setNotice(
        "Pendaftaran diproses. Periksa inbox dan folder spam untuk kode OTP.",
        "success"
      );
    } catch (error) {
      setNotice(friendlyError(error));
    } finally {
      setLoading(registerButton, false, "Buat akun");
    }
  });

  otpForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();

    if (!otpForm.reportValidity()) return;

    const email = sessionStorage.getItem(PENDING_EMAIL_KEY);

    if (!email) {
      setNotice("Sesi pendaftaran tidak ditemukan.");

      showRegisterStep();
      return;
    }

    const values = new FormData(otpForm);
    const token = String(values.get("token") || "").trim();

    if (!/^\d{6,8}$/.test(token)) {
      setNotice("Masukkan kode OTP sebanyak 6–8 angka.");
      return;
    }

    setLoading(verifyButton, true, "Verifikasi akun");

    try {
      await verifySignupOtp(email, token);

      sessionStorage.removeItem(PENDING_EMAIL_KEY);

      navigate(ROUTES.dashboard);
    } catch (error) {
      setNotice(friendlyError(error));
    } finally {
      setLoading(verifyButton, false, "Verifikasi akun");
    }
  });

  resendButton.addEventListener("click", async () => {
    clearNotice();

    const email = sessionStorage.getItem(PENDING_EMAIL_KEY);

    if (!email) {
      setNotice("Email pendaftaran tidak ditemukan.");
      return;
    }

    resendButton.disabled = true;
    resendButton.textContent = "Mengirim...";

    try {
      await resendSignupOtp(email);

      setNotice(
        "Permintaan pengiriman kode diproses. Periksa email dan folder spam.",
        "success"
      );
    } catch (error) {
      setNotice(friendlyError(error));
    } finally {
      resendButton.disabled = false;
      resendButton.textContent = "Kirim ulang kode";
    }
  });

  changeEmailButton.addEventListener("click", () => {
    sessionStorage.removeItem(PENDING_EMAIL_KEY);
    otpForm.reset();

    showRegisterStep();
  });
}

bindPasswordToggles();

if (pageType === "login") {
  initializeLogin();
}

if (pageType === "register") {
  initializeRegister();
}

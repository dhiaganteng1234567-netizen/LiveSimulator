import { checkSupabaseConnection } from "./supabase.js";

const checkButton = document.querySelector("#check-connection");
const connectionIndicator = document.querySelector(
  "#connection-indicator"
);
const connectionTitle = document.querySelector("#connection-title");
const connectionMessage = document.querySelector("#connection-message");
const connectionDetails = document.querySelector("#connection-details");

function setConnectionState(state, title, message, details = "") {
  connectionIndicator.className = "connection-indicator";

  if (state) {
    connectionIndicator.classList.add(state);
  }

  connectionTitle.textContent = title;
  connectionMessage.textContent = message;
  connectionDetails.textContent = details;
}

async function handleConnectionCheck() {
  if (checkButton.disabled) {
    return;
  }

  checkButton.disabled = true;
  checkButton.classList.add("is-loading");

  checkButton.innerHTML = `
    <span class="button-icon">↻</span>
    Memeriksa...
  `;

  setConnectionState(
    "checking",
    "Sedang memeriksa",
    "Menghubungi layanan Supabase...",
    ""
  );

  try {
    const result = await checkSupabaseConnection();

    if (result.ok) {
      setConnectionState(
        "connected",
        "Koneksi berhasil",
        result.message,
        result.details
      );
    } else {
      setConnectionState(
        "error",
        "Koneksi belum siap",
        result.message,
        result.details
      );
    }
  } catch (error) {
    setConnectionState(
      "error",
      "Terjadi kesalahan",
      "Pemeriksaan koneksi gagal.",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );
  } finally {
    checkButton.disabled = false;
    checkButton.classList.remove("is-loading");

    checkButton.innerHTML = `
      <span class="button-icon">↻</span>
      Periksa koneksi
    `;
  }
}

checkButton.addEventListener("click", handleConnectionCheck);

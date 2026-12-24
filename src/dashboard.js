import {
  getCurrentSession,
  logout
} from "./auth.js";

import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

import {
  APP_URL,
  ROUTES
} from "./config.js";

const accountName = document.querySelector("#account-name");
const accountUsername = document.querySelector("#account-username");
const accountEmail = document.querySelector("#account-email");
const accountRole = document.querySelector("#account-role");
const dashboardMessage = document.querySelector("#dashboard-message");
const logoutButton = document.querySelector("#logout-button");

function navigate(path) {
  window.location.assign(new URL(path, APP_URL).toString());
}

function showMessage(message) {
  dashboardMessage.textContent = message;
  dashboardMessage.hidden = false;
}

function getInitials(name) {
  return String(name || "LS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

async function loadPlayerProfile(session) {
  const user = session.user;

  accountEmail.textContent = user.email || "-";

  const metadata = user.user_metadata || {};

  const fallbackUsername = metadata.username || "player";
  const fallbackDisplayName =
    metadata.display_name || fallbackUsername;

  accountName.textContent = fallbackDisplayName;
  accountUsername.textContent = fallbackUsername;

  const profilePath =
    `/rest/v1/profiles?select=username,display_name,role&id=eq.${encodeURIComponent(user.id)}&limit=1`;

  const response = await supabaseRequest(profilePath, {
    method: "GET",
    accessToken: session.access_token
  });

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    throw new Error(
      data?.message || "Tidak dapat memuat profil dari database."
    );
  }

  if (Array.isArray(data) && data.length > 0) {
    const profile = data[0];

    accountName.textContent =
      profile.display_name || fallbackDisplayName;

    accountUsername.textContent =
      profile.username || fallbackUsername;

    accountRole.textContent =
      profile.role === "admin" ? "Administrator" : "Player";

    return;
  }

  accountRole.textContent = "Player";

  showMessage(
    "Akun berhasil login, tetapi profil belum ditemukan. Periksa trigger database Supabase."
  );
}

async function initializeDashboard() {
  try {
    const session = await getCurrentSession();

    if (!session?.user) {
      navigate(ROUTES.login);
      return;
    }

    await loadPlayerProfile(session);
  } catch (error) {
    showMessage(
      error instanceof Error
        ? error.message
        : "Tidak dapat memverifikasi akun."
    );
  }
}

logoutButton.addEventListener("click", async () => {
  if (logoutButton.disabled) return;

  logoutButton.disabled = true;
  logoutButton.textContent = "Keluar...";

  try {
    await logout();
    navigate(ROUTES.home);
  } catch {
    navigate(ROUTES.home);
  }
});

initializeDashboard();

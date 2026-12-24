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
      data?.message || "Tidak dapat memuat profil pemain."
    );
  }

  if (Array.isArray(data) && data.length > 0) {
    const profile = data[0];

    accountUsername.textContent =
      profile.username || fallbackUsername;

    accountRole.textContent =
      profile.role === "admin"
        ? "Administrator"
        : "Player";
  }

  // This label describes the current login session,
  // not email verification.
  const accountState = document.querySelector(".account-state");

  if (accountState) {
    accountState.textContent = "SESI AKUN AKTIF";
  }

  return {
    fallbackDisplayName
  };
}

async function loadCharacter(session) {
  const path =
    `/rest/v1/characters?select=id,character_name,gender,avatar_id,birth_place,nationality,city,biography&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`;

  const response = await supabaseRequest(path, {
    method: "GET",
    accessToken: session.access_token
  });

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    throw new Error(
      data?.message ||
      data?.details ||
      "Tidak dapat memuat karakter."
    );
  }

  return Array.isArray(data) && data.length
    ? data[0]
    : null;
}

function updateCharacterDashboard(character) {
  accountName.textContent = character.character_name;

  const nextStepTitle =
    document.querySelector(".next-step-content h2");

  const nextStepDescription =
    document.querySelector(".next-step-content p");

  const nextStepTag =
    document.querySelector(".coming-tag");

  if (nextStepTitle) {
    nextStepTitle.textContent = "Karakter berhasil dibuat.";
  }

  if (nextStepDescription) {
    nextStepDescription.textContent =
      "Identitas karaktermu sudah tersimpan. Kamu siap melanjutkan perjalanan di dunia LIFE SIMULATOR MMO.";
  }

  if (nextStepTag) {
    nextStepTag.textContent = "MAIN DASHBOARD · PART 4";
  }
}

async function initializeDashboard() {
  try {
    const session = await getCurrentSession();

    if (!session?.user) {
      navigate(ROUTES.login);
      return;
    }

    await loadPlayerProfile(session);

    const character = await loadCharacter(session);

    if (!character) {
      navigate(ROUTES.characterCreation);
      return;
    }

    updateCharacterDashboard(character);

  } catch (error) {
    showMessage(
      error instanceof Error
        ? error.message
        : "Tidak dapat memuat akun."
    );
  }
}

logoutButton.addEventListener("click", async () => {
  if (logoutButton.disabled) return;

  logoutButton.disabled = true;
  logoutButton.textContent = "Keluar...";

  try {
    await logout();
  } finally {
    navigate(ROUTES.home);
  }
});

initializeDashboard();

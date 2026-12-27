import {
  getCurrentSession,
  logout
} from "./auth.js";

import {
  loadPlayerData
} from "./player-data.js";

import {
  initSoundEffects
} from "./sound.js";

import {
  APP_URL,
  ROUTES
} from "./config.js";

import {
  getCountry
} from "./countries.js";

function navigate(path) {
  window.location.assign(
    new URL(path, APP_URL).toString()
  );
}

function initials(value) {
  return String(value || "LS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function renderSettings(data, session) {
  const { profile, character } = data;

  const image = document.querySelector("#settings-avatar-image");
  const fallback = document.querySelector("#settings-avatar-fallback");

  fallback.textContent = initials(
    character?.character_name || profile.username
  );

  if (profile.avatar_url) {
    image.src = profile.avatar_url;
    image.hidden = false;
    fallback.hidden = true;

    image.onerror = () => {
      image.hidden = true;
      fallback.hidden = false;
    };
  } else {
    image.hidden = true;
    fallback.hidden = false;
  }

  document.querySelector("#settings-account-name").textContent =
    character?.character_name || profile.display_name;

  document.querySelector("#settings-account-username").textContent =
    `@${profile.username}`;

  document.querySelector("#settings-account-email").textContent =
    session.user.email || "-";

  const country = getCountry(character?.nationality);

  document.querySelector("#settings-country-flag").textContent =
    country.flag;

  document.querySelector("#settings-country-name").textContent =
    country.name;
}

function renderSoundStatus() {
  const button = document.querySelector("[data-sound-toggle]");
  const status = document.querySelector("#settings-sound-status");

  if (!button || !status) return;

  const enabled = button.getAttribute("aria-pressed") === "true";

  status.textContent = enabled
    ? "Efek suara aktif."
    : "Efek suara dinonaktifkan.";
}

async function initializeSettings() {
  try {
    const session = await getCurrentSession();

    if (!session?.user) {
      navigate(ROUTES.login);
      return;
    }

    const data = await loadPlayerData(session);

    renderSettings(data, session);
    renderSoundStatus();

  } catch (error) {
    document.querySelector("#settings-account-name").textContent =
      error instanceof Error
        ? error.message
        : "Pengaturan gagal dimuat.";
  }
}

const logoutButton = document.querySelector("#logout-button");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    try {
      await logout();
    } finally {
      navigate(ROUTES.home);
    }
  });
}

const soundButton = document.querySelector("[data-sound-toggle]");

if (soundButton) {
  soundButton.addEventListener("click", () => {
    setTimeout(renderSoundStatus, 0);
  });
}

initSoundEffects();
initializeSettings();

import {
  getCurrentSession,
  logout
} from "./auth.js";

import {
  loadPlayerData,
  uploadProfilePhoto,
  formatNumber
} from "./player-data.js";

import {
  initSoundEffects,
  playSound
} from "./sound.js";

import {
  APP_URL,
  ROUTES
} from "./config.js";

/* ========================================================
   ELEMENTS
======================================================== */

const logoutButton = document.querySelector(
  "#logout-button"
);

const photoInput = document.querySelector(
  "#profile-photo-input"
);

const photoButton = document.querySelector(
  "#change-photo-button"
);

const toast = document.querySelector(
  "#dashboard-message"
);

let currentSession = null;
let currentProfile = null;
let currentCharacter = null;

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

let toastTimeout = null;

function showToast(message) {
  if (!toast) return;

  toast.textContent = message;
  toast.hidden = false;

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}

/* ========================================================
   PROFILE PHOTO
======================================================== */

function initials(value) {
  return String(value || "LS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function setImage(imageElement, fallbackElement, url, name) {
  fallbackElement.textContent = initials(name);

  if (!url) {
    imageElement.removeAttribute("src");
    imageElement.hidden = true;
    fallbackElement.hidden = false;
    return;
  }

  imageElement.src = url;
  imageElement.hidden = false;
  fallbackElement.hidden = true;

  imageElement.onerror = () => {
    imageElement.hidden = true;
    fallbackElement.hidden = false;
  };
}

function renderProfilePhoto(profile, character) {
  const playerName = character?.character_name ||
    profile.display_name ||
    profile.username;

  document.querySelector("#photo-player-name").textContent =
    playerName;

  setImage(
    document.querySelector("#header-profile-photo"),
    document.querySelector("#header-photo-fallback"),
    profile.avatar_url,
    playerName
  );

  setImage(
    document.querySelector("#profile-photo"),
    document.querySelector("#profile-photo-placeholder"),
    profile.avatar_url,
    playerName
  );
}

/* ========================================================
   CHARACTER AVATAR
======================================================== */

const skinColors = {
  light: "#f2c9aa",
  fair: "#dfb18e",
  medium: "#be8968",
  tan: "#a87351",
  brown: "#80543e",
  dark: "#593b30"
};

const hairColors = {
  black: "#27252a",
  brown: "#633f2d",
  blonde: "#cfaa55",
  red: "#914a35",
  gray: "#a6aab5",
  blue: "#447eae"
};

const clothesColors = {
  urban_blue: "#347bd0",
  urban_gold: "#b18a48",
  urban_green: "#317a5b",
  urban_purple: "#7254b9",
  urban_red: "#9e4356",
  urban_silver: "#64788e"
};

function renderCharacter(character) {
  const avatar = document.querySelector(
    "#dashboard-avatar"
  );

  if (!avatar) return;

  avatar.style.setProperty(
    "--skin-color",
    skinColors[character.skin_tone] || skinColors.medium
  );

  avatar.style.setProperty(
    "--hair-color",
    hairColors[character.hair_color] || hairColors.black
  );

  avatar.style.setProperty(
    "--clothes-color",
    clothesColors[character.avatar_id] || clothesColors.urban_blue
  );

  avatar.dataset.hair = character.hair_style || "short";
  avatar.dataset.clothing = character.clothing_style || "casual";
  avatar.dataset.accessory = character.accessory_id || "none";

  document.querySelector("#visual-character-name").textContent =
    character.character_name.toUpperCase();
}

/* ========================================================
   RENDER PLAYER DATA
======================================================== */

function renderDashboard(data) {
  const {
    profile,
    character,
    stats
  } = data;

  currentProfile = profile;
  currentCharacter = character;

  const displayName = character.character_name;

  document.querySelector("#welcome-name").textContent =
    displayName;

  document.querySelector("#header-character-name").textContent =
    displayName;

  document.querySelector("#header-username").textContent =
    `@${profile.username}`;

  document.querySelector("#player-city").textContent =
    character.city;

  document.querySelector("#player-nationality").textContent =
    character.nationality;

  document.querySelector("#player-birthplace").textContent =
    character.birth_place;

  renderProfilePhoto(profile, character);
  renderCharacter(character);

  const level = Number(stats?.level ?? 1);
  const xp = Number(stats?.xp ?? 0);
  const reputation = Number(stats?.reputation ?? 0);
  const health = Number(stats?.health ?? 100);

  document.querySelector("#stat-level").textContent =
    formatNumber(level);

  document.querySelector("#stat-xp").textContent =
    formatNumber(xp);

  document.querySelector("#stat-reputation").textContent =
    formatNumber(reputation);

  document.querySelector("#stat-health").textContent =
    `${health}/100`;

  document.querySelector("#progress-level").textContent =
    formatNumber(level);

  document.querySelector("#progress-xp").textContent =
    `${formatNumber(xp)} XP`;
}

/* ========================================================
   PROFILE PHOTO UPLOAD
======================================================== */

photoButton.addEventListener("click", () => {
  photoInput.click();
});

photoInput.addEventListener("change", async () => {
  const file = photoInput.files?.[0];

  if (!file || !currentSession) return;

  photoButton.disabled = true;
  photoButton.textContent = "Mengunggah...";

  try {
    const url = await uploadProfilePhoto(
      currentSession,
      file
    );

    currentProfile.avatar_url = url;

    renderProfilePhoto(
      currentProfile,
      currentCharacter
    );

    showToast("Foto profil berhasil diperbarui.");
    playSound("success");

  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : "Foto profil gagal diunggah."
    );

    playSound("error");
  } finally {
    photoButton.disabled = false;
    photoButton.textContent = "Ganti foto";

    photoInput.value = "";
  }
});

/* ========================================================
   LOGOUT
======================================================== */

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

/* ========================================================
   INITIALIZATION
======================================================== */

async function initializeDashboard() {
  try {
    currentSession = await getCurrentSession();

    if (!currentSession?.user) {
      navigate(ROUTES.login);
      return;
    }

    const data = await loadPlayerData(
      currentSession
    );

    if (!data.character) {
      navigate(ROUTES.characterCreation);
      return;
    }

    if (!data.stats) {
      throw new Error(
        "Statistik pemain belum ditemukan. Jalankan migration 006."
      );
    }

    renderDashboard(data);

  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : "Dashboard gagal dimuat."
    );
  }
}

initSoundEffects();

initializeDashboard();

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

import {
  getCountry
} from "./countries.js";

const logoutButton = document.querySelector("#logout-button");
const photoInput = document.querySelector("#profile-photo-input");
const photoButton = document.querySelector("#change-photo-button");
const toast = document.querySelector("#dashboard-message");

let currentSession = null;
let currentProfile = null;
let currentCharacter = null;

let toastTimeout = null;

function navigate(path) {
  window.location.assign(
    new URL(path, APP_URL).toString()
  );
}

function showToast(message) {
  if (!toast) return;

  toast.textContent = message;
  toast.hidden = false;

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}

function initials(value) {
  return String(value || "LS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function setImage(image, fallback, url, name) {
  if (!image || !fallback) return;

  fallback.textContent = initials(name);

  if (!url) {
    image.removeAttribute("src");
    image.hidden = true;
    fallback.hidden = false;
    return;
  }

  image.src = url;
  image.hidden = false;
  fallback.hidden = true;

  image.onerror = () => {
    image.hidden = true;
    fallback.hidden = false;
  };
}

function renderProfilePhoto(profile, character) {
  const name =
    character.character_name ||
    profile.display_name ||
    profile.username;

  const headerImage = document.querySelector("#header-profile-photo");
  const headerFallback = document.querySelector("#header-photo-fallback");

  const profileImage = document.querySelector("#profile-photo");
  const profileFallback = document.querySelector("#profile-photo-placeholder");

  setImage(
    headerImage,
    headerFallback,
    profile.avatar_url,
    name
  );

  setImage(
    profileImage,
    profileFallback,
    profile.avatar_url,
    name
  );

  document.querySelector("#photo-player-name").textContent = name;
}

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
  const avatar = document.querySelector("#dashboard-avatar");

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

function renderCountry(nationality) {
  const country = getCountry(nationality);

  document.querySelector("#player-nationality").textContent =
    country.name;

  document.querySelector("#player-country-flag").textContent =
    country.flag;

  document.querySelector("#header-country-flag").textContent =
    country.flag;
}

function renderLevel(stats) {
  const level = Math.max(1, Number(stats.level || 1));
  const xp = Math.max(0, Number(stats.xp || 0));

  const requiredXP = 100 + ((level - 1) * 50);
  const remainingXP = Math.max(0, requiredXP - xp);

  const percentage = Math.min(
    100,
    Math.max(0, (xp / requiredXP) * 100)
  );

  document.querySelector("#stat-level").textContent =
    formatNumber(level);

  document.querySelector("#stat-xp").textContent =
    formatNumber(xp);

  document.querySelector("#progress-level").textContent =
    formatNumber(level);

  document.querySelector("#progress-xp").textContent =
    `${formatNumber(xp)} / ${formatNumber(requiredXP)} XP`;

  document.querySelector("#progress-next-xp").textContent =
    `${formatNumber(remainingXP)} XP menuju level berikutnya`;

  document.querySelector("#level-progress-fill").style.width =
    `${percentage}%`;
}

function renderDashboard(data) {
  const { profile, character, stats } = data;

  if (!character) {
    navigate(ROUTES.characterCreation);
    return;
  }

  if (!stats) {
    throw new Error(
      "Statistik pemain belum ditemukan. Jalankan PART 6/7 SQL."
    );
  }

  currentProfile = profile;
  currentCharacter = character;

  document.querySelector("#welcome-name").textContent =
    character.character_name;

  document.querySelector("#header-character-name").textContent =
    character.character_name;

  document.querySelector("#header-username").textContent =
    `@${profile.username}`;

  document.querySelector("#player-city").textContent =
    character.city;

  renderCountry(character.nationality);
  renderProfilePhoto(profile, character);
  renderCharacter(character);
  renderLevel(stats);

  document.querySelector("#stat-reputation").textContent =
    formatNumber(stats.reputation || 0);

  document.querySelector("#stat-health").textContent =
    `${Number(stats.health ?? 100)}/100`;
}

if (photoButton && photoInput) {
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
}

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    logoutButton.textContent = "Keluar...";

    try {
      await logout();
    } finally {
      navigate(ROUTES.home);
    }
  });
}

async function initializeDashboard() {
  try {
    currentSession = await getCurrentSession();

    if (!currentSession?.user) {
      navigate(ROUTES.login);
      return;
    }

    const data = await loadPlayerData(currentSession);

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

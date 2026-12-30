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

import {
  getMyResources,
  energyToXP,
  gameNumber,
  getEnergyPercentage
} from "./game-api.js";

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

function showToast(message, type = "success") {
  if (!toast) return;

  toast.textContent = message;
  toast.hidden = false;

  toast.classList.toggle(
    "game-toast-success",
    type === "success"
  );

  toast.classList.toggle(
    "game-toast-error",
    type === "error"
  );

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

  const playerName = document.querySelector("#photo-player-name");

  if (playerName) {
    playerName.textContent = name;
  }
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

  const nameElement = document.querySelector("#visual-character-name");

  if (nameElement) {
    nameElement.textContent =
      character.character_name.toUpperCase();
  }
}

function renderCountry(nationality) {
  const country = getCountry(nationality);

  const nationalityElement = document.querySelector("#player-nationality");
  const countryFlag = document.querySelector("#player-country-flag");
  const headerFlag = document.querySelector("#header-country-flag");

  if (nationalityElement) {
    nationalityElement.textContent = country.name;
  }

  if (countryFlag) {
    countryFlag.textContent = country.flag;
  }

  if (headerFlag) {
    headerFlag.textContent = country.flag;
  }

  // Remove the old city section.
  const cityElement = document.querySelector("#player-city");

  if (cityElement) {
    cityElement.closest(".location-content")?.remove();
  }

  const countryCard = nationalityElement?.closest(".dashboard-card");

  if (countryCard) {
    const title = countryCard.querySelector(
      ".dashboard-card-heading h3"
    );

    const kicker = countryCard.querySelector(
      ".dashboard-card-heading .section-kicker"
    );

    if (title) title.textContent = "Kewarganegaraan";
    if (kicker) kicker.textContent = "PLAYER COUNTRY";
  }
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

  const levelElement = document.querySelector("#stat-level");
  const xpElement = document.querySelector("#stat-xp");
  const progressLevel = document.querySelector("#progress-level");
  const progressXP = document.querySelector("#progress-xp");
  const progressNext = document.querySelector("#progress-next-xp");
  const progressFill = document.querySelector("#level-progress-fill");

  if (levelElement) levelElement.textContent = formatNumber(level);
  if (xpElement) xpElement.textContent = formatNumber(xp);
  if (progressLevel) progressLevel.textContent = formatNumber(level);

  if (progressXP) {
    progressXP.textContent =
      `${formatNumber(xp)} / ${formatNumber(requiredXP)} XP`;
  }

  if (progressNext) {
    progressNext.textContent =
      `${formatNumber(remainingXP)} XP menuju level berikutnya`;
  }

  if (progressFill) {
    progressFill.style.width = `${percentage}%`;
  }
}

function mountEnergyStyles() {
  if (
    document.querySelector(
      'link[href="/src/energy-ui.css"]'
    )
  ) {
    return;
  }

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "/src/energy-ui.css";

  document.head.appendChild(link);
}

function mountDashboardEnergy() {
  if (document.querySelector("#dashboard-energy")) return;

  const progressPanel = document.querySelector(".progress-panel");

  if (!progressPanel) return;

  progressPanel.insertAdjacentHTML(
    "afterend",
    `
      <section id="dashboard-energy" class="energy-panel">
        <div class="energy-empty-warning">
          Memuat energi pemain...
        </div>
      </section>
    `
  );
}

function renderDashboardEnergy(resources) {
  const container = document.querySelector("#dashboard-energy");

  if (!container) return;

  const percentage = getEnergyPercentage(resources);

  container.innerHTML = `
    <div class="energy-panel-top">
      <div class="energy-title">
        <span class="energy-icon">ϟ</span>
        <div>
          <strong>Energi pemain</strong>
          <small>Regenerasi 1 energi per menit</small>
        </div>
      </div>

      <div class="energy-value">
        ${gameNumber(resources.energy)}
        <span>/ ${gameNumber(resources.max_energy)}</span>
      </div>
    </div>

    <div class="energy-track">
      <div
        class="energy-fill ${percentage <= 20 ? "energy-low" : ""}"
        style="width:${percentage}%"
      ></div>
    </div>

    <div class="energy-panel-bottom">
      <span><strong>${Math.floor(percentage)}%</strong> tersedia</span>
      <span>+5 kapasitas setiap naik level</span>
    </div>

    <div class="energy-xp-preview">
      Potensi XP dari 100% energi:
      <strong>${gameNumber(energyToXP(resources.max_energy))} XP</strong>
    </div>

    <p class="energy-note">
      Energi digunakan untuk belajar, bekerja, dan melatih skill.
    </p>
  `;
}

function renderDashboard(data) {
  const {
    profile,
    character,
    stats
  } = data;

  if (!character) {
    navigate(ROUTES.characterCreation);
    return;
  }

  if (!stats) {
    throw new Error(
      "Statistik pemain belum ditemukan. Periksa migration PART 6."
    );
  }

  currentProfile = profile;
  currentCharacter = character;

  const welcomeName = document.querySelector("#welcome-name");
  const headerName = document.querySelector("#header-character-name");
  const headerUsername = document.querySelector("#header-username");

  if (welcomeName) {
    welcomeName.textContent = character.character_name;
  }

  if (headerName) {
    headerName.textContent = character.character_name;
  }

  if (headerUsername) {
    headerUsername.textContent = `@${profile.username}`;
  }

  renderCountry(character.nationality);
  renderProfilePhoto(profile, character);
  renderCharacter(character);
  renderLevel(stats);

  const reputation = document.querySelector("#stat-reputation");
  const health = document.querySelector("#stat-health");

  if (reputation) {
    reputation.textContent = formatNumber(stats.reputation || 0);
  }

  if (health) {
    health.textContent = `${Number(stats.health ?? 100)}/100`;
  }
}

function activateNewNavigation() {
  const routes = {
    "Education": ROUTES.education,
    "Career": ROUTES.career,
    "Skills": ROUTES.skills
  };

  document.querySelectorAll(
    ".game-nav-item.disabled-nav"
  ).forEach((item) => {
    const label = Array.from(
      item.querySelectorAll("span")
    ).map((span) => span.textContent.trim()).find(
      (value) => routes[value]
    );

    if (!label) return;

    const link = document.createElement("a");

    link.className = "game-nav-item";
    link.href = routes[label];
    link.innerHTML = item.innerHTML;

    link.querySelector("small")?.remove();

    item.replaceWith(link);
  });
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
          : "Foto profil gagal diunggah.",
        "error"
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

    activateNewNavigation();
    mountEnergyStyles();
    mountDashboardEnergy();

    const [data, resources] = await Promise.all([
      loadPlayerData(currentSession),
      getMyResources(currentSession)
    ]);

    renderDashboard(data);
    renderDashboardEnergy(resources);

  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : "Dashboard gagal dimuat.",
      "error"
    );
  }
}

initSoundEffects();
initializeDashboard();

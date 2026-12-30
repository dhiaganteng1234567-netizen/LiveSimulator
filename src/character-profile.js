import {
  getCurrentSession,
  logout
} from "./auth.js";

import {
  loadPlayerData,
  uploadProfilePhoto,
  updateMyCharacter,
  getNameChangeInfo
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
  getCountry,
  populateCountrySelect
} from "./countries.js";

const form = document.querySelector("#character-profile-form");

const saveButton = document.querySelector("#save-character-button");
const messageElement = document.querySelector("#character-save-message");
const toast = document.querySelector("#character-profile-toast");

const photoInput = document.querySelector("#character-photo-input");
const photoButton = document.querySelector("#character-change-photo");

const biographyInput = document.querySelector("#edit-biography");
const biographyCount = document.querySelector("#edit-biography-count");

const nationalitySelect = document.querySelector("#edit-nationality");
const logoutButton = document.querySelector("#logout-button");

let currentSession = null;
let currentProfile = null;
let currentCharacter = null;

let toastTimeout = null;

function navigate(path) {
  window.location.assign(
    new URL(path, APP_URL).toString()
  );
}

function setNotice(message, type = "error") {
  messageElement.textContent = message;
  messageElement.className = `form-notice notice-${type}`;
  messageElement.hidden = !message;
}

function clearNotice() {
  messageElement.textContent = "";
  messageElement.hidden = true;
  messageElement.className = "form-notice";
}

function showToast(message, type = "success") {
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

function setLoading(loading) {
  saveButton.disabled = loading;
  saveButton.classList.toggle("is-loading", loading);

  saveButton.textContent = loading
    ? "Menyimpan..."
    : "Simpan perubahan →";
}

function removeCityField() {
  const cityInput = document.querySelector("#edit-city");

  if (!cityInput) return;

  const section = cityInput.closest(".customization-section");

  cityInput.closest(".form-field")?.remove();

  if (section) {
    const title = section.querySelector("h3");
    const description = section.querySelector("p");

    if (title) {
      title.textContent = "Kewarganegaraan";
    }

    if (description) {
      description.textContent =
        "Pilih negara kewarganegaraan pemain.";
    }
  }
}

function initials(name) {
  return String(name || "LS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function updateProfilePhoto(url, name) {
  const image = document.querySelector("#character-profile-photo");

  const fallback = document.querySelector(
    "#character-profile-photo-fallback"
  );

  fallback.textContent = initials(name);

  if (!url) {
    image.hidden = true;
    image.removeAttribute("src");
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

function updateCountry(nationality) {
  const country = getCountry(nationality);

  const flagElement = document.querySelector(
    "#profile-country-flag"
  );

  const nameElement = document.querySelector(
    "#profile-country-name"
  );

  if (flagElement) {
    flagElement.textContent = country.flag;
  }

  if (nameElement) {
    nameElement.textContent = country.name;
  }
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

      updateProfilePhoto(
        url,
        currentCharacter.character_name
      );

      showToast("Foto profil berhasil diperbarui.");
      playSound("success");

    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Foto profil gagal diperbarui.",
        "error"
      );

      playSound("error");

    } finally {
      photoButton.disabled = false;
      photoButton.textContent = "Ganti foto profil";
      photoInput.value = "";
    }
  });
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

const outfitColors = {
  urban_blue: "#347bd0",
  urban_gold: "#b18a48",
  urban_green: "#317a5b",
  urban_purple: "#7254b9",
  urban_red: "#9e4356",
  urban_silver: "#64788e"
};

function updateCharacterPreview(character) {
  const visual = document.querySelector(
    "#profile-character-visual"
  );

  if (!visual) return;

  visual.style.setProperty(
    "--skin-color",
    skinColors[character.skin_tone] || skinColors.medium
  );

  visual.style.setProperty(
    "--hair-color",
    hairColors[character.hair_color] || hairColors.black
  );

  visual.style.setProperty(
    "--clothes-color",
    outfitColors[character.avatar_id] || outfitColors.urban_blue
  );

  visual.dataset.hair = character.hair_style || "short";
  visual.dataset.clothing = character.clothing_style || "casual";
  visual.dataset.accessory = character.accessory_id || "none";

  document.querySelector("#preview-character-name").textContent =
    String(character.character_name || "PLAYER").toUpperCase();
}

function renderNameChangeStatus(character) {
  const element = document.querySelector("#name-change-status");
  const status = getNameChangeInfo(character);

  element.textContent = status.message;

  element.style.color = status.canChange
    ? "#62d6a3"
    : "#e7bd73";
}

function setInputValue(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.value = value ?? "";
  }
}

function selectRadio(name, value) {
  const radio = form.querySelector(
    `input[name="${name}"][value="${value}"]`
  );

  if (radio) {
    radio.checked = true;
  }
}

function genderLabel(value) {
  const labels = {
    male: "Laki-laki",
    female: "Perempuan",
    other: "Lainnya"
  };

  return labels[value] || "Tidak diketahui";
}

function populateProfile(data) {
  currentProfile = data.profile;
  currentCharacter = data.character;

  const profile = data.profile;
  const character = data.character;

  document.querySelector("#profile-character-name").textContent =
    character.character_name;

  document.querySelector("#profile-account-username").textContent =
    `@${profile.username}`;

  document.querySelector("#profile-account-email").textContent =
    currentSession.user.email || "-";

  document.querySelector("#profile-gender-label").textContent =
    genderLabel(character.gender);

  updateProfilePhoto(
    profile.avatar_url,
    character.character_name
  );

  updateCountry(character.nationality);

  setInputValue(
    "edit-character-name",
    character.character_name
  );

  setInputValue(
    "edit-biography",
    character.biography || ""
  );

  setInputValue(
    "edit-hair-style",
    character.hair_style
  );

  setInputValue(
    "edit-hair-color",
    character.hair_color
  );

  setInputValue(
    "edit-clothing",
    character.clothing_style
  );

  setInputValue(
    "edit-accessory",
    character.accessory_id
  );

  setInputValue(
    "edit-avatar",
    character.avatar_id
  );

  populateCountrySelect(
    nationalitySelect,
    character.nationality
  );

  selectRadio(
    "skin_tone",
    character.skin_tone
  );

  updateCharacterPreview(character);
  renderNameChangeStatus(character);

  biographyCount.textContent =
    `${(character.biography || "").length} / 250`;
}

function getFormCharacter() {
  const values = new FormData(form);

  return {
    character_name: String(
      values.get("character_name") || ""
    ).trim(),

    // Gender is preserved from the saved character.
    gender: currentCharacter.gender,

    avatar_id: String(
      values.get("avatar_id") || ""
    ),

    hair_style: String(
      values.get("hair_style") || ""
    ),

    hair_color: String(
      values.get("hair_color") || ""
    ),

    skin_tone: String(
      values.get("skin_tone") || ""
    ),

    clothing_style: String(
      values.get("clothing_style") || ""
    ),

    accessory_id: String(
      values.get("accessory_id") || ""
    ),

    // Legacy database fields retained internally.
    birth_place: "Tidak dicantumkan",
    city: "Tidak dicantumkan",

    nationality: String(
      values.get("nationality") || ""
    ).trim(),

    biography: String(
      values.get("biography") || ""
    ).trim()
  };
}

function validateCharacter(data) {
  if (
    data.character_name.length < 2 ||
    data.character_name.length > 24
  ) {
    throw new Error(
      "Nama karakter harus 2–24 karakter."
    );
  }

  if (data.biography.length > 250) {
    throw new Error(
      "Biografi maksimal 250 karakter."
    );
  }

  const choices = {
    avatar_id: [
      "urban_blue",
      "urban_gold",
      "urban_green",
      "urban_purple",
      "urban_red",
      "urban_silver"
    ],

    hair_style: [
      "short",
      "long",
      "curly",
      "wavy",
      "bun",
      "fade"
    ],

    hair_color: [
      "black",
      "brown",
      "blonde",
      "red",
      "gray",
      "blue"
    ],

    skin_tone: [
      "light",
      "fair",
      "medium",
      "tan",
      "brown",
      "dark"
    ],

    clothing_style: [
      "casual",
      "formal",
      "streetwear",
      "sporty",
      "business",
      "elegant"
    ],

    accessory_id: [
      "none",
      "glasses",
      "cap",
      "headphones",
      "necklace",
      "earrings"
    ]
  };

  for (const [field, allowed] of Object.entries(choices)) {
    if (!allowed.includes(data[field])) {
      throw new Error(`Pilihan ${field} tidak valid.`);
    }
  }

  if (!getCountry(data.nationality).code) {
    throw new Error("Pilih kewarganegaraan yang tersedia.");
  }
}

function bindLivePreview() {
  form.addEventListener("input", () => {
    updateCharacterPreview(getFormCharacter());
  });

  form.addEventListener("change", () => {
    updateCharacterPreview(getFormCharacter());
    updateCountry(nationalitySelect.value);
  });

  biographyInput.addEventListener("input", () => {
    biographyCount.textContent =
      `${biographyInput.value.length} / 250`;
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  clearNotice();

  if (!form.reportValidity()) return;

  if (!currentSession || !currentCharacter) {
    setNotice("Sesi pemain tidak ditemukan.");
    return;
  }

  const data = getFormCharacter();

  try {
    validateCharacter(data);
  } catch (error) {
    setNotice(
      error instanceof Error
        ? error.message
        : "Data profil tidak valid."
    );

    playSound("error");
    return;
  }

  const nameHasChanged =
    data.character_name !== currentCharacter.character_name;

  const renameStatus = getNameChangeInfo(currentCharacter);

  if (nameHasChanged && !renameStatus.canChange) {
    setNotice(renameStatus.message);
    playSound("error");
    return;
  }

  setLoading(true);

  try {
    await updateMyCharacter(
      currentSession,
      data
    );

    const refreshedData = await loadPlayerData(
      currentSession
    );

    populateProfile(refreshedData);

    setNotice(
      "Profil berhasil diperbarui.",
      "success"
    );

    showToast("Perubahan profil berhasil disimpan.");
    playSound("save");

  } catch (error) {
    const message = String(error?.message || "");

    if (message.includes("NAME_CHANGE_COOLDOWN")) {
      setNotice(
        "Nama hanya bisa diubah sekali setiap tujuh hari setelah perubahan pertama."
      );
    } else if (message.includes("GENDER_CANNOT_BE_CHANGED")) {
      setNotice(
        "Jenis kelamin tidak dapat diubah setelah karakter dibuat."
      );
    } else if (message.includes("CHARACTER_NOT_FOUND")) {
      setNotice("Profil karakter tidak ditemukan.");
    } else if (message.includes("AUTHENTICATION_REQUIRED")) {
      setNotice("Sesi login tidak valid.");
      navigate(ROUTES.login);
    } else {
      setNotice(message || "Gagal menyimpan profil.");
    }

    playSound("error");

  } finally {
    setLoading(false);
  }
});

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

async function initializeCharacterProfile() {
  removeCityField();

  try {
    currentSession = await getCurrentSession();

    if (!currentSession?.user) {
      navigate(ROUTES.login);
      return;
    }

    const data = await loadPlayerData(currentSession);

    if (!data.character) {
      navigate(ROUTES.characterCreation);
      return;
    }

    populateProfile(data);
    bindLivePreview();

  } catch (error) {
    setNotice(
      error instanceof Error
        ? error.message
        : "Profil gagal dimuat."
    );
  }
}

initSoundEffects();
initializeCharacterProfile();

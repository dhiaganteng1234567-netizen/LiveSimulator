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

/* ========================================================
   ELEMENTS
======================================================== */

const form = document.querySelector(
  "#character-profile-form"
);

const saveButton = document.querySelector(
  "#save-character-button"
);

const messageElement = document.querySelector(
  "#character-save-message"
);

const toast = document.querySelector(
  "#character-profile-toast"
);

const photoInput = document.querySelector(
  "#character-photo-input"
);

const photoButton = document.querySelector(
  "#character-change-photo"
);

const biographyInput = document.querySelector(
  "#edit-biography"
);

const biographyCount = document.querySelector(
  "#edit-biography-count"
);

const logoutButton = document.querySelector(
  "#logout-button"
);

let currentSession = null;
let currentProfile = null;
let currentCharacter = null;

let toastTimeout = null;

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

function setNotice(message, type = "error") {
  messageElement.textContent = message;

  messageElement.className =
    `form-notice notice-${type}`;

  messageElement.hidden = !message;
}

function clearNotice() {
  messageElement.textContent = "";
  messageElement.hidden = true;
  messageElement.className = "form-notice";
}

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}

/* ========================================================
   BUTTON LOADING
======================================================== */

function setLoading(loading) {
  saveButton.disabled = loading;

  saveButton.classList.toggle(
    "is-loading",
    loading
  );

  saveButton.textContent = loading
    ? "Menyimpan..."
    : "Simpan perubahan →";
}

/* ========================================================
   PROFILE PHOTO
======================================================== */

function initials(name) {
  return String(name || "LS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function updateProfilePhoto(url, name) {
  const image = document.querySelector(
    "#character-profile-photo"
  );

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
        : "Foto profil gagal diperbarui."
    );

    playSound("error");

  } finally {
    photoButton.disabled = false;
    photoButton.textContent = "Ganti foto profil";

    photoInput.value = "";
  }
});

/* ========================================================
   CHARACTER VISUAL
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

  visual.dataset.hair = character.hair_style;
  visual.dataset.clothing = character.clothing_style;
  visual.dataset.accessory = character.accessory_id;

  document.querySelector(
    "#preview-character-name"
  ).textContent = character.character_name.toUpperCase();
}

/* ========================================================
   NAME CHANGE STATUS
======================================================== */

function renderNameChangeStatus(character) {
  const element = document.querySelector(
    "#name-change-status"
  );

  const status = getNameChangeInfo(character);

  element.textContent = status.message;

  element.style.color = status.canChange
    ? "#62d6a3"
    : "#e7bd73";
}

/* ========================================================
   FORM VALUES
======================================================== */

function setInputValue(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.value = value ?? "";
  }
}

function getSelectedRadio(name) {
  const selected = form.querySelector(
    `input[name="${name}"]:checked`
  );

  return selected?.value || "";
}

function selectRadio(name, value) {
  const radio = form.querySelector(
    `input[name="${name}"][value="${value}"]`
  );

  if (radio) {
    radio.checked = true;
  }
}

/* ========================================================
   FILL FORM
======================================================== */

function populateProfile(data) {
  currentProfile = data.profile;
  currentCharacter = data.character;

  const profile = data.profile;
  const character = data.character;

  document.querySelector(
    "#profile-character-name"
  ).textContent = character.character_name;

  document.querySelector(
    "#profile-account-username"
  ).textContent = `@${profile.username}`;

  document.querySelector(
    "#profile-account-email"
  ).textContent = currentSession.user.email || "-";

  updateProfilePhoto(
    profile.avatar_url,
    character.character_name
  );

  setInputValue(
    "edit-character-name",
    character.character_name
  );

  setInputValue(
    "edit-gender",
    character.gender
  );

  setInputValue(
    "edit-biography",
    character.biography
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

  setInputValue(
    "edit-birth-place",
    character.birth_place
  );

  setInputValue(
    "edit-nationality",
    character.nationality
  );

  setInputValue(
    "edit-city",
    character.city
  );

  selectRadio(
    "skin_tone",
    character.skin_tone
  );

  updateCharacterPreview(character);

  renderNameChangeStatus(character);

  biographyCount.textContent =
    `${character.biography.length} / 250`;
}

/* ========================================================
   LIVE PREVIEW
======================================================== */

function getFormCharacter() {
  const values = new FormData(form);

  return {
    character_name: String(
      values.get("character_name") || ""
    ).trim(),

    gender: String(
      values.get("gender") || ""
    ),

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

    birth_place: String(
      values.get("birth_place") || ""
    ).trim(),

    nationality: String(
      values.get("nationality") || ""
    ).trim(),

    city: String(
      values.get("city") || ""
    ).trim(),

    biography: String(
      values.get("biography") || ""
    ).trim()
  };
}

function bindLivePreview() {
  form.addEventListener("input", () => {
    updateCharacterPreview(getFormCharacter());
  });

  form.addEventListener("change", () => {
    updateCharacterPreview(getFormCharacter());
  });

  biographyInput.addEventListener("input", () => {
    biographyCount.textContent =
      `${biographyInput.value.length} / 250`;
  });
}

/* ========================================================
   VALIDATION
======================================================== */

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
    gender: ["male", "female", "other"],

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
      throw new Error(
        `Pilihan ${field} tidak valid.`
      );
    }
  }

  if (data.birth_place.length < 2 || data.birth_place.length > 100) {
    throw new Error("Tempat lahir tidak valid.");
  }

  if (data.nationality.length < 2 || data.nationality.length > 80) {
    throw new Error("Kewarganegaraan tidak valid.");
  }

  if (data.city.length < 2 || data.city.length > 100) {
    throw new Error("Kota tempat tinggal tidak valid.");
  }
}

/* ========================================================
   SAVE CHARACTER
======================================================== */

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
    setNotice(error.message);
    playSound("error");
    return;
  }

  const nameHasChanged =
    data.character_name !== currentCharacter.character_name;

  const renameStatus = getNameChangeInfo(
    currentCharacter
  );

  if (
    nameHasChanged &&
    !renameStatus.canChange
  ) {
    setNotice(
      renameStatus.message,
      "error"
    );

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
      "Perubahan karakter berhasil disimpan.",
      "success"
    );

    playSound("save");

    showToast("Karakter berhasil diperbarui.");

  } catch (error) {
    const message = String(error?.message || "");

    if (message.includes("NAME_CHANGE_COOLDOWN")) {
      setNotice(
        "Nama hanya bisa diubah sekali setiap tujuh hari setelah perubahan pertama.",
        "error"
      );
    } else if (message.includes("CHARACTER_NOT_FOUND")) {
      setNotice("Karakter tidak ditemukan.", "error");
    } else if (message.includes("AUTHENTICATION_REQUIRED")) {
      setNotice("Sesi login tidak valid. Silakan login kembali.", "error");
      navigate(ROUTES.login);
    } else {
      setNotice(message || "Gagal menyimpan karakter.", "error");
    }

    playSound("error");

  } finally {
    setLoading(false);
  }
});

/* ========================================================
   LOGOUT
======================================================== */

logoutButton.addEventListener("click", async () => {
  if (logoutButton.disabled) return;

  logoutButton.disabled = true;

  try {
    await logout();
  } finally {
    navigate(ROUTES.home);
  }
});

/* ========================================================
   INITIALIZATION
======================================================== */

async function initializeCharacterProfile() {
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

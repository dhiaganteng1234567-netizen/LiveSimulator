import {
  getCurrentSession
} from "./auth.js";

import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

import {
  APP_URL,
  ROUTES
} from "./config.js";

import {
  initSoundEffects,
  playSound
} from "./sound.js";

import {
  populateCountrySelect,
  getCountry
} from "./countries.js";

const form = document.querySelector("#character-form");

const submitButton = document.querySelector(
  "#create-character-button"
);

const messageElement = document.querySelector(
  "#character-message"
);

const usernameElement = document.querySelector(
  "#creation-username"
);

const biographyInput = document.querySelector("#biography");
const biographyCount = document.querySelector("#biography-count");

const nationalityInput = document.querySelector(
  "#character-nationality"
);

let currentSession = null;

function navigate(path) {
  window.location.assign(
    new URL(path, APP_URL).toString()
  );
}

function setMessage(message, type = "error") {
  messageElement.textContent = message;
  messageElement.hidden = !message;
  messageElement.className = `form-notice notice-${type}`;
}

function clearMessage() {
  messageElement.textContent = "";
  messageElement.hidden = true;
  messageElement.className = "form-notice";
}

function setLoading(loading) {
  submitButton.disabled = loading;
  submitButton.classList.toggle("is-loading", loading);

  submitButton.textContent = loading
    ? "Menyimpan karakter..."
    : "Buat karakter →";
}

async function getExistingCharacter(userId, token) {
  const path =
    `/rest/v1/characters?select=id,user_id,character_name&user_id=eq.${encodeURIComponent(userId)}&limit=1`;

  const response = await supabaseRequest(path, {
    method: "GET",
    accessToken: token
  });

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    throw new Error(
      data?.message ||
      data?.details ||
      "Tidak dapat memeriksa karakter."
    );
  }

  return Array.isArray(data) && data.length
    ? data[0]
    : null;
}

const allowed = {
  genders: ["male", "female", "other"],

  avatars: [
    "urban_blue",
    "urban_gold",
    "urban_green",
    "urban_purple",
    "urban_red",
    "urban_silver"
  ],

  hairStyles: [
    "short",
    "long",
    "curly",
    "wavy",
    "bun",
    "fade"
  ],

  hairColors: [
    "black",
    "brown",
    "blonde",
    "red",
    "gray",
    "blue"
  ],

  skinTones: [
    "light",
    "fair",
    "medium",
    "tan",
    "brown",
    "dark"
  ],

  clothingStyles: [
    "casual",
    "formal",
    "streetwear",
    "sporty",
    "business",
    "elegant"
  ],

  accessories: [
    "none",
    "glasses",
    "cap",
    "headphones",
    "necklace",
    "earrings"
  ]
};

async function createCharacter(data) {
  const response = await supabaseRequest(
    "/rest/v1/characters",
    {
      method: "POST",
      accessToken: currentSession.access_token,

      headers: {
        "Prefer": "return=representation"
      },

      body: JSON.stringify({
        user_id: currentSession.user.id,

        character_name: data.characterName,
        gender: data.gender,
        avatar_id: data.avatarId,

        hair_style: data.hairStyle,
        hair_color: data.hairColor,
        skin_tone: data.skinTone,

        clothing_style: data.clothingStyle,
        accessory_id: data.accessoryId,

        // Internal compatibility value.
        // The player no longer enters a birthplace.
        birth_place: "Tidak dicantumkan",

        nationality: data.nationality,
        city: data.city,
        biography: data.biography
      })
    }
  );

  const result = await parseSupabaseResponse(response);

  if (!response.ok) {
    if (result?.code === "23505") {
      throw new Error(
        "Akun ini sudah mempunyai karakter. Satu akun hanya bisa mempunyai satu karakter."
      );
    }

    throw new Error(
      result?.message ||
      result?.details ||
      result?.hint ||
      "Karakter gagal disimpan."
    );
  }

  if (!Array.isArray(result) || result.length !== 1) {
    throw new Error(
      "Server tidak mengonfirmasi penyimpanan karakter."
    );
  }

  return result[0];
}

async function initializeCharacterCreation() {
  try {
    currentSession = await getCurrentSession();

    if (!currentSession?.user) {
      navigate(ROUTES.login);
      return;
    }

    const metadata =
      currentSession.user.user_metadata || {};

    usernameElement.textContent =
      metadata.username ||
      currentSession.user.email ||
      "PLAYER";

    populateCountrySelect(
      nationalityInput,
      "Indonesia"
    );

    const existing = await getExistingCharacter(
      currentSession.user.id,
      currentSession.access_token
    );

    if (existing) {
      navigate(ROUTES.dashboard);
    }

  } catch (error) {
    setMessage(
      error instanceof Error
        ? error.message
        : "Tidak dapat memeriksa akun."
    );

    submitButton.disabled = true;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  clearMessage();

  if (!form.reportValidity()) return;

  if (!currentSession?.user) {
    setMessage("Sesi login tidak ditemukan.");
    navigate(ROUTES.login);
    return;
  }

  const values = new FormData(form);

  const data = {
    characterName: String(
      values.get("character_name") || ""
    ).trim(),

    gender: String(
      values.get("gender") || ""
    ),

    avatarId: String(
      values.get("avatar_id") || ""
    ),

    hairStyle: String(
      values.get("hair_style") || ""
    ),

    hairColor: String(
      values.get("hair_color") || ""
    ),

    skinTone: String(
      values.get("skin_tone") || ""
    ),

    clothingStyle: String(
      values.get("clothing_style") || ""
    ),

    accessoryId: String(
      values.get("accessory_id") || ""
    ),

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

  if (
    data.characterName.length < 2 ||
    data.characterName.length > 24
  ) {
    setMessage("Nama karakter harus 2–24 karakter.");
    return;
  }

  if (!allowed.genders.includes(data.gender)) {
    setMessage("Jenis kelamin tidak valid.");
    return;
  }

  if (!allowed.avatars.includes(data.avatarId)) {
    setMessage("Warna outfit tidak valid.");
    return;
  }

  if (!allowed.hairStyles.includes(data.hairStyle)) {
    setMessage("Model rambut tidak valid.");
    return;
  }

  if (!allowed.hairColors.includes(data.hairColor)) {
    setMessage("Warna rambut tidak valid.");
    return;
  }

  if (!allowed.skinTones.includes(data.skinTone)) {
    setMessage("Warna kulit tidak valid.");
    return;
  }

  if (!allowed.clothingStyles.includes(data.clothingStyle)) {
    setMessage("Gaya pakaian tidak valid.");
    return;
  }

  if (!allowed.accessories.includes(data.accessoryId)) {
    setMessage("Aksesori tidak valid.");
    return;
  }

  if (!getCountry(data.nationality).code) {
    setMessage("Pilih kewarganegaraan yang tersedia.");
    return;
  }

  if (data.city.length < 2 || data.city.length > 100) {
    setMessage("Kota tempat tinggal tidak valid.");
    return;
  }

  if (data.biography.length > 250) {
    setMessage("Biografi maksimal 250 karakter.");
    return;
  }

  setLoading(true);

  try {
    await createCharacter(data);

    setMessage(
      "Karakter berhasil dibuat. Membuka dashboard...",
      "success"
    );

    playSound("success");
    navigate(ROUTES.dashboard);

  } catch (error) {
    setMessage(
      error instanceof Error
        ? error.message
        : "Karakter gagal disimpan."
    );

    playSound("error");

  } finally {
    setLoading(false);
  }
});

biographyInput.addEventListener("input", () => {
  biographyCount.textContent =
    `${biographyInput.value.length} / 250`;
});

initSoundEffects();
initializeCharacterCreation();

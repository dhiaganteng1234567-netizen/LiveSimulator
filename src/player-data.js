import {
  SUPABASE_URL
} from "./config.js";

import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

/* ========================================================
   HELPERS
======================================================== */

function playerId(session) {
  const id = session?.user?.id;

  if (!id) {
    throw new Error("Sesi pemain tidak valid.");
  }

  return id;
}

async function requestJson(path, options = {}) {
  const response = await supabaseRequest(path, options);

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    const error = new Error(
      data?.message ||
      data?.details ||
      data?.hint ||
      data?.error ||
      `Database error: HTTP ${response.status}`
    );

    error.status = response.status;
    error.code = data?.code || null;

    throw error;
  }

  return data;
}

/* ========================================================
   LOAD PLAYER DATA
======================================================== */

export async function loadPlayerData(session) {
  const userId = playerId(session);
  const encodedId = encodeURIComponent(userId);

  const profilePath =
    `/rest/v1/profiles?select=id,username,display_name,avatar_url,role,created_at&id=eq.${encodedId}&limit=1`;

  const characterPath =
    `/rest/v1/characters?select=*&user_id=eq.${encodedId}&limit=1`;

  const statsPath =
    `/rest/v1/player_stats?select=level,xp,reputation,health,fitness,created_at&user_id=eq.${encodedId}&limit=1`;

  const [profiles, characters, stats] = await Promise.all([
    requestJson(profilePath, {
      method: "GET",
      accessToken: session.access_token
    }),

    requestJson(characterPath, {
      method: "GET",
      accessToken: session.access_token
    }),

    requestJson(statsPath, {
      method: "GET",
      accessToken: session.access_token
    })
  ]);

  if (!Array.isArray(profiles) || profiles.length !== 1) {
    throw new Error("Profil akun tidak ditemukan.");
  }

  return {
    profile: profiles[0],
    character: Array.isArray(characters)
      ? characters[0] || null
      : null,
    stats: Array.isArray(stats)
      ? stats[0] || null
      : null
  };
}

/* ========================================================
   UPLOAD PROFILE PHOTO
======================================================== */

export async function uploadProfilePhoto(session, file) {
  const userId = playerId(session);

  if (!(file instanceof File)) {
    throw new Error("File foto tidak valid.");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error(
      "Format foto harus JPG, PNG, atau WEBP."
    );
  }

  const maximumSize = 2 * 1024 * 1024;

  if (file.size <= 0 || file.size > maximumSize) {
    throw new Error(
      "Ukuran foto maksimal 2 MB."
    );
  }

  // Upload to the user's own folder.
  const storagePath =
    `${encodeURIComponent(userId)}/avatar`;

  const uploadResponse = await supabaseRequest(
    `/storage/v1/object/profile-photos/${storagePath}`,
    {
      method: "POST",
      accessToken: session.access_token,

      headers: {
        "Content-Type": file.type,
        "x-upsert": "true",
        "cache-control": "3600"
      },

      body: file
    }
  );

  const uploadData = await parseSupabaseResponse(
    uploadResponse
  );

  if (!uploadResponse.ok) {
    throw new Error(
      uploadData?.message ||
      uploadData?.error ||
      "Foto gagal diunggah. Periksa Storage Policy."
    );
  }

  // Public bucket URL.
  const publicUrl =
    `${SUPABASE_URL}/storage/v1/object/public/profile-photos/${storagePath}?v=${Date.now()}`;

  // Save the public URL to the player's profile.
  const profilePath =
    `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`;

  const updateResponse = await supabaseRequest(
    profilePath,
    {
      method: "PATCH",
      accessToken: session.access_token,

      headers: {
        "Content-Type": "application/json",
        "Prefer": "return=representation"
      },

      body: JSON.stringify({
        avatar_url: publicUrl
      })
    }
  );

  const profileData = await parseSupabaseResponse(
    updateResponse
  );

  if (!updateResponse.ok) {
    throw new Error(
      profileData?.message ||
      profileData?.details ||
      "Foto sudah diunggah tetapi profil gagal diperbarui."
    );
  }

  if (
    !Array.isArray(profileData) ||
    profileData.length !== 1
  ) {
    throw new Error(
      "Foto diunggah, tetapi perubahan profil belum dapat dikonfirmasi."
    );
  }

  return publicUrl;
}

/* ========================================================
   UPDATE CHARACTER
======================================================== */

export async function updateMyCharacter(
  session,
  character
) {
  const userId = playerId(session);

  const payload = {
    p_character_name: character.character_name,

    p_gender: character.gender,

    p_avatar_id: character.avatar_id,

    p_hair_style: character.hair_style,

    p_hair_color: character.hair_color,

    p_skin_tone: character.skin_tone,

    p_clothing_style: character.clothing_style,

    p_accessory_id: character.accessory_id,

    p_birth_place: character.birth_place,

    p_nationality: character.nationality,

    p_city: character.city,

    p_biography: character.biography
  };

  const data = await requestJson(
    "/rest/v1/rpc/update_my_character",
    {
      method: "POST",
      accessToken: session.access_token,

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(payload)
    }
  );

  if (
    !data ||
    typeof data !== "object" ||
    data.user_id !== userId
  ) {
    throw new Error(
      "Server tidak mengembalikan karakter yang valid."
    );
  }

  return data;
}

/* ========================================================
   NAME CHANGE INFO
======================================================== */

export function getNameChangeInfo(character) {
  const count = Number(character?.name_change_count || 0);

  if (count === 0) {
    return {
      canChange: true,
      isFree: true,
      nextChangeAt: null,
      message: "Perubahan nama pertama gratis."
    };
  }

  if (!character.last_name_change_at) {
    return {
      canChange: false,
      isFree: false,
      nextChangeAt: null,
      message: "Status perubahan nama perlu diperiksa."
    };
  }

  const previousChange = new Date(
    character.last_name_change_at
  ).getTime();

  const nextChange = previousChange + 7 * 24 * 60 * 60 * 1000;

  const canChange = Date.now() >= nextChange;

  return {
    canChange,
    isFree: false,
    nextChangeAt: new Date(nextChange),

    message: canChange
      ? "Kamu sudah dapat mengganti nama."
      : `Perubahan nama berikutnya tersedia pada ${new Date(nextChange).toLocaleString("id-ID")}.`
  };
}

/* ========================================================
   FORMAT NUMBERS
======================================================== */

export function formatNumber(value) {
  return new Intl.NumberFormat("id-ID").format(
    Number(value || 0)
  );
}

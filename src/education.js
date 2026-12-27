import {
  getCurrentSession,
  logout
} from "./auth.js";

import {
  loadPlayerData,
  formatNumber
} from "./player-data.js";

import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

import {
  initSoundEffects,
  playSound
} from "./sound.js";

import {
  APP_URL,
  ROUTES
} from "./config.js";

const programContainer = document.querySelector(
  "#education-programs"
);

const activeContainer = document.querySelector(
  "#active-education"
);

const historyContainer = document.querySelector(
  "#education-history"
);

const filterSelect = document.querySelector(
  "#education-filter"
);

const messageElement = document.querySelector(
  "#education-message"
);

const logoutButton = document.querySelector(
  "#logout-button"
);

let currentSession = null;
let currentStats = null;

let programs = [];
let institutions = [];
let enrollments = [];
let studyLogs = [];

let toastTimeout = null;

function navigate(path) {
  window.location.assign(
    new URL(path, APP_URL).toString()
  );
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]
  );
}

function showMessage(message) {
  messageElement.textContent = message;
  messageElement.hidden = false;

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    messageElement.hidden = true;
  }, 3500);
}

function levelRequirement(level) {
  return 100 + ((Math.max(1, level) - 1) * 50);
}

async function requestJSON(path, options = {}) {
  const response = await supabaseRequest(path, options);

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    const error = new Error(
      data?.message ||
      data?.details ||
      data?.hint ||
      data?.error ||
      `Permintaan gagal (HTTP ${response.status}).`
    );

    error.code = data?.code || null;
    error.status = response.status;

    throw error;
  }

  return data;
}

function educationLevelName(level) {
  const labels = {
    elementary: "Sekolah Dasar",
    junior_high: "SMP",
    senior_high: "SMA",
    university: "Universitas",
    professional: "Profesional",
    course: "Kursus",
    certification: "Sertifikasi"
  };

  return labels[level] || "Pendidikan";
}

function getInstitution(institutionId) {
  return institutions.find(
    (institution) => institution.id === institutionId
  ) || null;
}

function completedEducationLevels() {
  const completedIds = new Set(
    enrollments
      .filter((item) => item.status === "completed")
      .map((item) => item.program_id)
  );

  return new Set(
    programs
      .filter((program) => completedIds.has(program.id))
      .map((program) => program.education_level)
  );
}

function hasCompletedProgram(programId) {
  return enrollments.some(
    (item) =>
      item.program_id === programId &&
      item.status === "completed"
  );
}

function getActiveEnrollment() {
  return enrollments.find(
    (item) => item.status === "enrolled"
  ) || null;
}

function renderPlayerProgress() {
  const level = Math.max(
    1,
    Number(currentStats?.level || 1)
  );

  const xp = Math.max(
    0,
    Number(currentStats?.xp || 0)
  );

  const required = levelRequirement(level);

  const percentage = Math.min(
    100,
    (xp / required) * 100
  );

  document.querySelector("#education-level").textContent =
    formatNumber(level);

  document.querySelector("#education-xp").textContent =
    `${formatNumber(xp)} XP`;

  document.querySelector("#education-xp-fill").style.width =
    `${percentage}%`;

  document.querySelector("#education-xp-label").textContent =
    `${formatNumber(xp)} / ${formatNumber(required)} XP`;
}

function renderActiveEducation() {
  const active = getActiveEnrollment();

  if (!active) {
    activeContainer.innerHTML = `
      <div class="education-empty">
        <div class="education-empty-icon">▤</div>
        <strong>Belum ada pendidikan aktif</strong>
        <p>
          Pilih program dari katalog untuk memulai pendidikan.
        </p>
      </div>
    `;

    return;
  }

  const program = programs.find(
    (item) => item.id === active.program_id
  );

  if (!program) {
    activeContainer.innerHTML = `
      <div class="education-empty">
        Program pendidikan tidak ditemukan.
      </div>
    `;

    return;
  }

  const institution = getInstitution(program.institution_id);

  const progress = Math.min(
    100,
    (
      Number(active.study_points || 0) /
      Number(program.required_study_points || 1)
    ) * 100
  );

  const progressText =
    `${formatNumber(active.study_points)} / ${formatNumber(program.required_study_points)} poin`;

  const actions = [
    {
      type: "reading",
      label: "Baca materi",
      reward: "+15 poin",
      icon: "▤"
    },
    {
      type: "practice",
      label: "Latihan",
      reward: "+25 poin",
      icon: "✦"
    },
    {
      type: "assignment",
      label: "Kerjakan tugas",
      reward: "+35 poin",
      icon: "✓"
    }
  ];

  activeContainer.innerHTML = `
    <div class="active-program">

      <div class="active-program-header">
        <span class="education-level-tag">
          ${escapeHTML(educationLevelName(program.education_level))}
        </span>
        <span class="education-status-tag">SEDANG BERJALAN</span>
      </div>

      <h3>${escapeHTML(program.title)}</h3>

      <p class="active-program-institution">
        ${escapeHTML(institution?.name || "Institusi pendidikan")}
        · ${escapeHTML(institution?.city || "")}
      </p>

      <p class="active-program-description">
        ${escapeHTML(program.description)}
      </p>

      <div class="program-progress-info">
        <strong>Progres belajar</strong>
        <span>${progressText}</span>
      </div>

      <div class="program-progress-track">
        <div
          class="program-progress-fill"
          style="width:${progress}%"
        ></div>
      </div>

      <div class="program-progress-footer">
        <span>${Math.floor(progress)}% selesai</span>
        <span>${formatNumber(program.xp_reward)} XP saat lulus</span>
      </div>

      <div class="study-action-heading">
        <strong>Aktivitas belajar</strong>
        <small>Pilih aktivitas untuk menambah progres.</small>
      </div>

      <div class="study-action-grid">
        ${actions.map((action) => `
          <button
            class="study-action-button"
            type="button"
            data-action="study"
            data-id="${escapeHTML(active.id)}"
            data-type="${action.type}"
          >
            <span class="study-action-icon">${action.icon}</span>
            <strong>${action.label}</strong>
            <small>${action.reward}</small>
          </button>
        `).join("")}
      </div>

      <p class="study-action-note">
        Program akan selesai secara otomatis ketika semua poin belajar terpenuhi.
      </p>

    </div>
  `;
}

function getProgramAvailability(program) {
  const level = Number(currentStats?.level || 1);
  const active = getActiveEnrollment();

  if (hasCompletedProgram(program.id)) {
    return {
      enabled: false,
      label: "Sudah lulus",
      status: "completed"
    };
  }

  if (active) {
    return {
      enabled: false,
      label: "Selesaikan program aktif",
      status: "blocked"
    };
  }

  if (level < program.min_level) {
    return {
      enabled: false,
      label: `Membutuhkan Level ${program.min_level}`,
      status: "locked"
    };
  }

  const completedLevels = completedEducationLevels();

  if (
    program.required_previous_level &&
    !completedLevels.has(program.required_previous_level)
  ) {
    return {
      enabled: false,
      label: `Syarat ${educationLevelName(program.required_previous_level)} belum terpenuhi`,
      status: "locked"
    };
  }

  return {
    enabled: true,
    label: "Daftar program →",
    status: "available"
  };
}

function renderPrograms() {
  const selectedCategory = filterSelect.value;

  const filtered = programs.filter((program) => {
    return (
      selectedCategory === "all" ||
      program.education_level === selectedCategory
    );
  });

  document.querySelector("#education-program-count").textContent =
    `${filtered.length} program tersedia`;

  if (!filtered.length) {
    programContainer.innerHTML = `
      <div class="education-empty">
        Tidak ada program dalam kategori ini.
      </div>
    `;

    return;
  }

  programContainer.innerHTML = filtered.map((program) => {
    const institution = getInstitution(program.institution_id);
    const availability = getProgramAvailability(program);

    return `
      <article class="education-program-card">

        <div class="program-card-top">
          <span class="education-level-tag">
            ${escapeHTML(educationLevelName(program.education_level))}
          </span>

          <span class="program-xp-reward">
            +${formatNumber(program.xp_reward)} XP
          </span>
        </div>

        <h3>${escapeHTML(program.title)}</h3>

        <p class="program-major">
          ${escapeHTML(program.major)}
        </p>

        <p class="program-description">
          ${escapeHTML(program.description)}
        </p>

        <div class="program-card-details">
          <div>
            <span>Institusi</span>
            <strong>${escapeHTML(institution?.name || "-")}</strong>
          </div>

          <div>
            <span>Minimal level</span>
            <strong>Level ${formatNumber(program.min_level)}</strong>
          </div>

          <div>
            <span>Poin belajar</span>
            <strong>${formatNumber(program.required_study_points)}</strong>
          </div>
        </div>

        <button
          class="button ${
            availability.enabled ? "button-primary" : "button-outline"
          } program-enroll-button"
          type="button"
          data-action="enroll"
          data-id="${escapeHTML(program.id)}"
          ${availability.enabled ? "" : "disabled"}
        >
          ${escapeHTML(availability.label)}
        </button>

      </article>
    `;
  }).join("");
}

function renderHistory() {
  const completed = enrollments
    .filter((item) => item.status === "completed")
    .sort((a, b) => {
      return String(b.completed_at || "")
        .localeCompare(String(a.completed_at || ""));
    });

  if (!completed.length) {
    historyContainer.innerHTML = `
      <div class="education-empty">
        <strong>Belum ada riwayat pendidikan.</strong>
        <p>Program yang telah kamu selesaikan akan muncul di sini.</p>
      </div>
    `;

    return;
  }

  historyContainer.innerHTML = completed.map((item) => {
    const program = programs.find(
      (entry) => entry.id === item.program_id
    );

    return `
      <article class="education-history-item">
        <div class="history-status-icon">✓</div>

        <div class="history-information">
          <strong>${escapeHTML(program?.title || "Program pendidikan")}</strong>
          <small>${escapeHTML(program?.major || "")}</small>
        </div>

        <div class="history-grade">
          <strong>${escapeHTML(item.grade_letter || "-")}</strong>
          <small>${Number(item.final_grade || 0).toFixed(2)}</small>
        </div>

        <span class="history-completed-label">LULUS</span>
      </article>
    `;
  }).join("");
}

async function loadEducationData() {
  const userId = encodeURIComponent(currentSession.user.id);

  const [
    playerData,
    programData,
    institutionData,
    enrollmentData,
    studyLogData
  ] = await Promise.all([
    loadPlayerData(currentSession),

    requestJSON(
      "/rest/v1/education_programs?select=id,code,institution_id,title,education_level,major,description,min_level,required_previous_level,required_study_points,xp_reward&is_active=eq.true&order=education_level.asc",
      {
        method: "GET",
        accessToken: currentSession.access_token
      }
    ),

    requestJSON(
      "/rest/v1/education_institutions?select=id,code,name,institution_type,country_code,city,description&is_active=eq.true",
      {
        method: "GET",
        accessToken: currentSession.access_token
      }
    ),

    requestJSON(
      `/rest/v1/player_education?select=id,user_id,program_id,status,study_points,study_actions,academic_score_sum,final_grade,grade_letter,enrolled_at,completed_at&user_id=eq.${userId}&order=enrolled_at.desc`,
      {
        method: "GET",
        accessToken: currentSession.access_token
      }
    ),

    requestJSON(
      `/rest/v1/education_study_log?select=id,player_education_id,action_type,progress_gained,score_awarded,created_at&user_id=eq.${userId}&order=created_at.desc&limit=10`,
      {
        method: "GET",
        accessToken: currentSession.access_token
      }
    )
  ]);

  currentStats = playerData.stats;
  programs = Array.isArray(programData) ? programData : [];
  institutions = Array.isArray(institutionData) ? institutionData : [];
  enrollments = Array.isArray(enrollmentData) ? enrollmentData : [];
  studyLogs = Array.isArray(studyLogData) ? studyLogData : [];

  renderPlayerProgress();
  renderActiveEducation();
  renderPrograms();
  renderHistory();
}

async function enrollProgram(programId) {
  const result = await requestJSON(
    "/rest/v1/rpc/enroll_education",
    {
      method: "POST",
      accessToken: currentSession.access_token,

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        p_program_id: programId
      })
    }
  );

  return result;
}

async function performStudy(educationId, actionType) {
  const result = await requestJSON(
    "/rest/v1/rpc/study_education",
    {
      method: "POST",
      accessToken: currentSession.access_token,

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        p_player_education_id: educationId,
        p_action_type: actionType
      })
    }
  );

  return result;
}

function friendlyError(error) {
  const message = String(error?.message || "");

  const errors = {
    EDUCATION_LEVEL_REQUIREMENT:
      "Level pemain belum memenuhi persyaratan program.",

    EDUCATION_PREREQUISITE_NOT_MET:
      "Kamu harus menyelesaikan jenjang pendidikan sebelumnya.",

    EDUCATION_ALREADY_IN_PROGRESS:
      "Selesaikan program pendidikan yang sedang berjalan terlebih dahulu.",

    PROGRAM_ALREADY_COMPLETED:
      "Program ini sudah pernah kamu selesaikan.",

    PROGRAM_NOT_FOUND:
      "Program pendidikan tidak ditemukan.",

    EDUCATION_RECORD_NOT_FOUND:
      "Data pendidikan tidak ditemukan.",

    EDUCATION_NOT_ACTIVE:
      "Program ini sudah tidak aktif.",

    INVALID_STUDY_ACTION:
      "Aktivitas belajar tidak valid.",

    AUTHENTICATION_REQUIRED:
      "Sesi login tidak valid."
  };

  for (const [code, text] of Object.entries(errors)) {
    if (message.includes(code)) {
      return text;
    }
  }

  return message || "Permintaan pendidikan gagal.";
}

programContainer.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");

  if (!button || button.disabled) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  button.disabled = true;

  try {
    if (action === "enroll") {
      await enrollProgram(id);

      showMessage("Pendaftaran pendidikan berhasil.");
      playSound("success");
    }

    if (action === "study") {
      return;
    }

    await loadEducationData();

  } catch (error) {
    showMessage(friendlyError(error));
    playSound("error");

    button.disabled = false;
  }
});

activeContainer.addEventListener("click", async (event) => {
  const button = event.target.closest(
    "button[data-action='study']"
  );

  if (!button || button.disabled) return;

  const educationId = button.dataset.id;
  const actionType = button.dataset.type;

  button.disabled = true;
  button.classList.add("is-loading");

  try {
    await performStudy(
      educationId,
      actionType
    );

    await loadEducationData();

    const active = getActiveEnrollment();

    if (!active) {
      showMessage(
        "Selamat! Program pendidikan selesai dan XP sudah diberikan."
      );
    } else {
      showMessage("Aktivitas belajar berhasil dicatat.");
    }

    playSound("success");

  } catch (error) {
    showMessage(friendlyError(error));
    playSound("error");

    button.disabled = false;
    button.classList.remove("is-loading");
  }
});

filterSelect.addEventListener("change", renderPrograms);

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

async function initializeEducation() {
  try {
    currentSession = await getCurrentSession();

    if (!currentSession?.user) {
      navigate(ROUTES.login);
      return;
    }

    await loadEducationData();

  } catch (error) {
    showMessage(friendlyError(error));

    programContainer.innerHTML = `
      <div class="education-empty">
        Katalog pendidikan gagal dimuat.
      </div>
    `;
  }
}

initSoundEffects();
initializeEducation();

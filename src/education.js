import {
  getCurrentSession,
  logout
} from "./auth.js";

import {
  loadPlayerData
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
  gameRPC,
  gameRows,
  getMyResources,
  energyToXP,
  gameNumber,
  escapeGameHTML,
  getEnergyPercentage
} from "./game-api.js";

const programContainer = document.querySelector("#education-programs");
const activeContainer = document.querySelector("#active-education");
const historyContainer = document.querySelector("#education-history");
const energyContainer = document.querySelector("#education-energy");
const buffContainer = document.querySelector("#education-buffs");
const filterSelect = document.querySelector("#education-filter");
const messageElement = document.querySelector("#education-message");
const logoutButton = document.querySelector("#logout-button");

let currentSession = null;
let currentStats = null;
let resources = null;

let programs = [];
let institutions = [];
let enrollments = [];
let buffs = [];

let busy = false;
let toastTimeout = null;

function navigate(path) {
  window.location.assign(new URL(path, APP_URL).toString());
}

function showMessage(message, type = "success") {
  messageElement.textContent = message;
  messageElement.hidden = false;

  messageElement.classList.toggle(
    "game-toast-success",
    type === "success"
  );

  messageElement.classList.toggle(
    "game-toast-error",
    type === "error"
  );

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    messageElement.hidden = true;
  }, 4000);
}

function levelRequirement(level) {
  return 100 + ((Math.max(1, level) - 1) * 50);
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

function getInstitution(id) {
  return institutions.find((item) => item.id === id) || null;
}

function getActiveEnrollment() {
  return enrollments.find(
    (item) => item.status === "enrolled"
  ) || null;
}

function getProgramForEnrollment(enrollment) {
  return programs.find(
    (program) => program.id === enrollment.program_id
  ) || null;
}

function getProgramHistory(programId) {
  return enrollments.filter(
    (item) => item.program_id === programId
  );
}

function hasCompletedLevel(level) {
  return enrollments.some((enrollment) => {
    if (enrollment.status !== "completed") return false;

    const program = getProgramForEnrollment(enrollment);

    return program?.education_level === level;
  });
}

function renderEnergy() {
  if (!resources) return;

  const percentage = getEnergyPercentage(resources);
  const potentialXP = energyToXP(resources.energy);

  const isEmpty = resources.energy < 1;

  energyContainer.innerHTML = `
    <div class="energy-panel-top">
      <div class="energy-title">
        <span class="energy-icon">ϟ</span>
        <div>
          <strong>Energi belajar</strong>
          <small>Pemulihan otomatis 1 energi per menit</small>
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
      <span><strong>${Math.floor(percentage)}%</strong> energi tersedia</span>
      <span>+5 kapasitas setiap naik level</span>
    </div>

    <div class="energy-xp-preview">
      Jika belajar sekarang:
      <strong>+${gameNumber(potentialXP)} XP</strong>
    </div>

    <button
      id="study-button"
      class="energy-action-button"
      type="button"
      ${isEmpty || busy ? "disabled" : ""}
    >
      ${busy ? "Memproses..." : "▤  Belajar sekarang"}
    </button>

    <p class="energy-note">
      Satu kali belajar akan menggunakan seluruh energi yang tersedia.
      XP dihitung dari energi yang benar-benar dipakai.
    </p>
  `;
}

function renderEducationBuff() {
  if (!buffContainer) return;
  const buff = buffs.find((item) => item.buff_code === "academic_progress");
  const bonus = Number(buff?.bonus_percent || 0);
  buffContainer.innerHTML = `
    <div class="education-buff-card">
      <span class="education-buff-icon">▤</span>
      <div>
        <strong>${escapeGameHTML(buff?.buff_name || "Academic Focus")}</strong>
        <p>${escapeGameHTML(buff?.description || "Latih Academic untuk meningkatkan progres belajar.")} Bonus diterapkan otomatis saat belajar.</p>
      </div>
      <b>+${gameNumber(bonus)}%</b>
    </div>
  `;
}

function renderActiveEducation() {
  const active = getActiveEnrollment();

  if (!active) {
    activeContainer.innerHTML = `
      <div class="education-independent">
        <div class="education-independent-icon">✦</div>

        <div>
          <span class="section-kicker">INDEPENDENT LEARNING</span>
          <h3>Belajar Mandiri</h3>
          <p>
            Kamu tidak sedang mengikuti program pendidikan.
            Kamu tetap dapat belajar dan mendapatkan XP tanpa batas program.
          </p>
        </div>

        <span class="independent-status">TERSEDIA</span>
      </div>
    `;

    return;
  }

  const program = getProgramForEnrollment(active);

  if (!program) {
    activeContainer.innerHTML = `
      <div class="education-empty">
        Program pendidikan tidak ditemukan.
      </div>
    `;

    return;
  }

  const institution = getInstitution(program.institution_id);

  const required = Math.max(
    1,
    Number(program.required_study_points || 1)
  );

  const points = Number(active.study_points || 0);

  const progress = Math.min(
    100,
    (points / required) * 100
  );

  const remaining = Math.max(0, required - points);

  activeContainer.innerHTML = `
    <article class="active-program game-card-enter">

      <div class="active-program-header">
        <span class="education-level-tag">
          ${escapeGameHTML(educationLevelName(program.education_level))}
        </span>

        <span class="education-status-tag">SEDANG BERJALAN</span>
      </div>

      <h3>${escapeGameHTML(program.title)}</h3>

      <p class="active-program-institution">
        ${escapeGameHTML(institution?.name || "Institusi pendidikan")}
        · ${escapeGameHTML(institution?.city || "")}
      </p>

      <p class="active-program-description">
        ${escapeGameHTML(program.description)}
      </p>

      <div class="program-progress-info">
        <strong>Progres program</strong>
        <span>${gameNumber(points)} / ${gameNumber(required)}</span>
      </div>

      <div class="program-progress-track">
        <div
          class="program-progress-fill"
          style="width:${progress}%"
        ></div>
      </div>

      <div class="program-progress-footer">
        <span>${Math.floor(progress)}% selesai</span>
        <span>${gameNumber(remaining)} poin tersisa</span>
      </div>

      <div class="program-study-tip">
        <span>ϟ</span>
        Belajar menghabiskan seluruh energi. Energi yang digunakan
        juga menentukan XP yang kamu terima.
      </div>

    </article>
  `;
}

function getProgramAvailability(program) {
  const level = Number(currentStats?.level || 1);
  const active = getActiveEnrollment();

  if (active) {
    return {
      enabled: false,
      label: "Selesaikan program aktif dahulu"
    };
  }

  if (level < Number(program.min_level || 1)) {
    return {
      enabled: false,
      label: `Membutuhkan Level ${program.min_level}`
    };
  }

  if (
    program.required_previous_level &&
    !hasCompletedLevel(program.required_previous_level)
  ) {
    return {
      enabled: false,
      label: `Syarat ${educationLevelName(program.required_previous_level)} belum terpenuhi`
    };
  }

  const completed = getProgramHistory(program.id).some(
    (item) => item.status === "completed"
  );

  return {
    enabled: true,
    label: completed ? "Ambil program kembali →" : "Daftar program →"
  };
}

function renderPrograms() {
  const category = filterSelect.value;

  const filtered = programs.filter((program) => {
    return category === "all" ||
      program.education_level === category;
  });

  document.querySelector("#education-program-count").textContent =
    `${filtered.length} program tersedia`;

  if (!filtered.length) {
    programContainer.innerHTML = `
      <div class="education-empty">
        Tidak ada program pada kategori ini.
      </div>
    `;

    return;
  }

  programContainer.innerHTML = filtered.map((program) => {
    const institution = getInstitution(program.institution_id);

    const availability = getProgramAvailability(program);

    const completedCount = getProgramHistory(program.id).filter(
      (item) => item.status === "completed"
    ).length;

    return `
      <article class="education-program-card game-card-enter">

        <div class="program-card-top">
          <span class="education-level-tag">
            ${escapeGameHTML(educationLevelName(program.education_level))}
          </span>

          <span class="program-repeat-tag">
            ${completedCount > 0
              ? `Lulus ${completedCount}×`
              : "PROGRAM"}
          </span>
        </div>

        <h3>${escapeGameHTML(program.title)}</h3>

        <p class="program-major">
          ${escapeGameHTML(program.major)}
        </p>

        <p class="program-description">
          ${escapeGameHTML(program.description)}
        </p>

        <div class="program-card-details">

          <div>
            <span>Institusi</span>
            <strong>${escapeGameHTML(institution?.name || "-")}</strong>
          </div>

          <div>
            <span>Minimal level</span>
            <strong>Level ${gameNumber(program.min_level)}</strong>
          </div>

          <div>
            <span>Poin kelulusan</span>
            <strong>${gameNumber(program.required_study_points)}</strong>
          </div>

        </div>

        <button
          class="button ${
            availability.enabled
              ? "button-primary"
              : "button-outline"
          } program-enroll-button"
          type="button"
          data-action="enroll"
          data-id="${escapeGameHTML(program.id)}"
          ${availability.enabled ? "" : "disabled"}
        >
          ${escapeGameHTML(availability.label)}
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
        <strong>Belum ada kelulusan.</strong>
        <p>Program yang selesai akan tersimpan di sini.</p>
      </div>
    `;

    return;
  }

  historyContainer.innerHTML = completed.map((item) => {
    const program = getProgramForEnrollment(item);

    return `
      <article class="education-history-item">

        <div class="history-status-icon">✓</div>

        <div class="history-information">
          <strong>${escapeGameHTML(program?.title || "Program pendidikan")}</strong>
          <small>${escapeGameHTML(program?.major || "")}</small>
        </div>

        <div class="history-grade">
          <strong>${escapeGameHTML(item.grade_letter || "-")}</strong>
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
    resourceData,
    programData,
    institutionData,
    enrollmentData,
    buffData
  ] = await Promise.all([
    loadPlayerData(currentSession),

    getMyResources(currentSession),

    gameRows(
      currentSession,
      "/rest/v1/education_programs?select=id,code,institution_id,title,education_level,major,description,min_level,required_previous_level,required_study_points&is_active=eq.true&order=education_level.asc"
    ),

    gameRows(
      currentSession,
      "/rest/v1/education_institutions?select=id,code,name,institution_type,country_code,city,description&is_active=eq.true"
    ),

    gameRows(
      currentSession,
      `/rest/v1/player_education?select=id,user_id,program_id,status,study_points,study_actions,academic_score_sum,final_grade,grade_letter,enrolled_at,completed_at&user_id=eq.${userId}&order=enrolled_at.desc`
    ),

    gameRPC(currentSession, "get_my_skill_buffs", {})
  ]);

  currentStats = playerData.stats;
  resources = resourceData;

  programs = programData;
  institutions = institutionData;
  enrollments = enrollmentData;
  buffs = Array.isArray(buffData) ? buffData : [];

  renderEducationBuff();
  renderEnergy();
  renderActiveEducation();
  renderPrograms();
  renderHistory();
}

async function enrollProgram(programId) {
  return gameRPC(
    currentSession,
    "enroll_education",
    {
      p_program_id: programId
    }
  );
}

async function studyNow() {
  if (busy) return;

  if (!resources || resources.energy < 1) {
    showMessage("Energi belum tersedia.", "error");
    return;
  }

  const confirmation = window.confirm(
    `Belajar akan menggunakan seluruh ${resources.energy} energi dan menghasilkan sekitar ${energyToXP(resources.energy)} XP. Lanjutkan?`
  );

  if (!confirmation) return;

  busy = true;
  renderEnergy();

  const button = document.querySelector("#study-button");

  if (button) {
    button.disabled = true;
    button.classList.add("is-loading");
  }

  try {
    const result = await gameRPC(
      currentSession,
      "study_education",
      {}
    );

    await loadEducationData();

    const energySpent = Number(result.energy_spent || 0);
    const xpEarned = Number(result.xp_earned || 0);

    let message =
      `Belajar selesai. ${energySpent} energi digunakan dan ${xpEarned} XP diperoleh.`;

    if (result.program_completed) {
      message += " Program pendidikan berhasil diselesaikan!";
    } else if (result.independent_study) {
      message += " Belajar mandiri berhasil.";
    }

    showMessage(message, "success");
    playSound("success");

  } catch (error) {
    showMessage(
      friendlyError(error),
      "error"
    );

    playSound("error");

  } finally {
    busy = false;
    renderEnergy();
  }
}

function friendlyError(error) {
  const message = String(error?.message || "");

  const errors = {
    NOT_ENOUGH_ENERGY:
      "Energi kamu belum cukup untuk belajar.",

    EDUCATION_LEVEL_REQUIREMENT:
      "Level pemain belum memenuhi persyaratan program.",

    EDUCATION_PREREQUISITE_NOT_MET:
      "Selesaikan jenjang pendidikan sebelumnya dahulu.",

    EDUCATION_ALREADY_IN_PROGRESS:
      "Kamu masih memiliki program pendidikan aktif.",

    PROGRAM_NOT_FOUND:
      "Program pendidikan tidak ditemukan.",

    AUTHENTICATION_REQUIRED:
      "Sesi login tidak valid."
  };

  for (const [code, text] of Object.entries(errors)) {
    if (message.includes(code)) return text;
  }

  return message || "Permintaan pendidikan gagal.";
}

programContainer.addEventListener("click", async (event) => {
  const button = event.target.closest(
    "button[data-action='enroll']"
  );

  if (!button || button.disabled || busy) return;

  const programId = button.dataset.id;

  button.disabled = true;
  button.textContent = "Mendaftarkan...";

  try {
    await enrollProgram(programId);

    await loadEducationData();

    showMessage("Pendaftaran program berhasil.");
    playSound("success");

  } catch (error) {
    showMessage(friendlyError(error), "error");
    playSound("error");

    button.disabled = false;
  }
});

energyContainer.addEventListener("click", (event) => {
  const button = event.target.closest("#study-button");

  if (button && !button.disabled) {
    studyNow();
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
    showMessage(friendlyError(error), "error");

    programContainer.innerHTML = `
      <div class="education-empty">
        Pendidikan gagal dimuat.
      </div>
    `;
  }
}

initSoundEffects();
initializeEducation();

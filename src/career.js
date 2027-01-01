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
  gameGold,
  escapeGameHTML,
  getEnergyPercentage
} from "./game-api.js";

const energyContainer = document.querySelector("#career-energy");
const buffContainer = document.querySelector("#career-buffs");
const activeJobContainer = document.querySelector("#active-job");
const jobsContainer = document.querySelector("#career-jobs");
const historyContainer = document.querySelector("#career-history");
const messageElement = document.querySelector("#career-message");
const logoutButton = document.querySelector("#logout-button");

let currentSession = null;
let currentStats = null;
let resources = null;

let jobs = [];
let playerJobs = [];
let educationHistory = [];
let workHistory = [];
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

function getActiveJob() {
  return playerJobs.find(
    (item) => item.status === "active"
  ) || null;
}

function getJob(jobId) {
  return jobs.find(
    (item) => item.id === jobId
  ) || null;
}

function hasEducation(level) {
  if (!level) return true;

  return educationHistory.some((item) => {
    if (item.status !== "completed") return false;

    const program = educationHistory.programs?.find(
      (entry) => entry.id === item.program_id
    );

    return program?.education_level === level;
  });
}

function renderEnergy() {
  if (!resources) return;

  const percentage = getEnergyPercentage(resources);
  const potentialXP = energyToXP(resources.energy);

  const isEmpty = resources.energy < 1;
  const active = getActiveJob();

  let actionLabel = active
    ? "▣  Bekerja sekarang"
    : "Pilih pekerjaan dahulu";

  energyContainer.innerHTML = `
    <div class="energy-panel-top">
      <div class="energy-title">
        <span class="energy-icon">ϟ</span>
        <div>
          <strong>Energi kerja</strong>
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
      <span><strong>${Math.floor(percentage)}%</strong> tersedia</span>
      <span>+5 kapasitas setiap naik level</span>
    </div>

    <div class="energy-xp-preview">
      Potensi XP dari satu sesi:
      <strong>+${gameNumber(potentialXP)} XP</strong>
    </div>

    <button
      id="work-button"
      class="energy-action-button"
      type="button"
      ${isEmpty || !active || busy ? "disabled" : ""}
    >
      ${busy ? "Memproses pekerjaan..." : actionLabel}
    </button>

    <p class="energy-note">
      Bekerja menggunakan seluruh energi yang tersedia.
      XP dihitung dari energi yang benar-benar dipakai.
    </p>
  `;
}

function renderWallet() {
  document.querySelector("#career-gold-balance").textContent =
    gameNumber(resources?.gold_coins || 0);
}

function renderCareerBuff() {
  if (!buffContainer) return;
  const buff = buffs.find((item) => item.buff_code === "career_income");
  const bonus = Number(buff?.bonus_percent || 0);
  buffContainer.innerHTML = `
    <div class="career-buff-card">
      <span class="career-buff-icon">✦</span>
      <div>
        <strong>${escapeGameHTML(buff?.buff_name || "Professional Network")}</strong>
        <p>${escapeGameHTML(buff?.description || "Latih skill profesional untuk meningkatkan pendapatan.")} Bonus diterapkan otomatis saat sesi kerja.</p>
      </div>
      <b>+${gameNumber(bonus)}%</b>
    </div>
  `;
}

function renderActiveJob() {
  const active = getActiveJob();

  if (!active) {
    activeJobContainer.innerHTML = `
      <div class="career-empty career-no-job">
        <div class="career-empty-icon">▣</div>
        <strong>Kamu belum memiliki pekerjaan.</strong>
        <p>
          Pilih pekerjaan di Job Market untuk mulai bekerja
          dan mendapatkan Koin Emas.
        </p>
      </div>
    `;

    return;
  }

  const job = getJob(active.job_id);

  if (!job) {
    activeJobContainer.innerHTML = `
      <div class="career-empty">
        Data pekerjaan aktif tidak ditemukan.
      </div>
    `;

    return;
  }

  activeJobContainer.innerHTML = `
    <article class="active-job-card game-card-enter">

      <div class="active-job-top">
        <span class="career-category-tag">
          ${escapeGameHTML(job.category)}
        </span>

        <span class="career-active-status">
          ● AKTIF
        </span>
      </div>

      <h3>${escapeGameHTML(job.title)}</h3>

      <p>${escapeGameHTML(job.description)}</p>

      <div class="active-job-stats">
        <div>
          <small>Sesi kerja</small>
          <strong>${gameNumber(active.work_sessions)}</strong>
        </div>

        <div>
          <small>Total pendapatan</small>
          <strong>${gameGold(active.total_gold_earned)}</strong>
        </div>

        <div>
          <small>Gaji dasar</small>
          <strong>${gameGold(job.salary_per_10_energy)} / 10 energi</strong>
        </div>
      </div>

      <div class="active-job-actions">
        <button
          class="button button-primary"
          type="button"
          data-action="resign"
          ${busy ? "disabled" : ""}
        >
          Mengundurkan diri
        </button>
      </div>

    </article>
  `;
}

function getJobAvailability(job) {
  const level = Number(currentStats?.level || 1);

  if (getActiveJob()) {
    return {
      enabled: false,
      label: "Kamu sudah memiliki pekerjaan"
    };
  }

  if (level < Number(job.min_level || 1)) {
    return {
      enabled: false,
      label: `Membutuhkan Level ${job.min_level}`
    };
  }

  if (
    job.required_education_level &&
    !educationHistory.some((item) => {
      if (item.status !== "completed") return false;

      return item.education_level ===
        job.required_education_level;
    })
  ) {
    return {
      enabled: false,
      label: "Persyaratan pendidikan belum terpenuhi"
    };
  }

  return {
    enabled: true,
    label: "Lamar pekerjaan →"
  };
}

function renderJobs() {
  document.querySelector("#career-job-count").textContent =
    `${jobs.length} pekerjaan tersedia`;

  if (!jobs.length) {
    jobsContainer.innerHTML = `
      <div class="career-empty">
        Belum ada pekerjaan tersedia.
      </div>
    `;

    return;
  }

  jobsContainer.innerHTML = jobs.map((job) => {
    const availability = getJobAvailability(job);

    const requiredEducation = job.required_education_level
      ? job.required_education_level.replaceAll("_", " ")
      : "Tidak ada";

    return `
      <article class="career-job-card game-card-enter">

        <div class="career-job-top">
          <span class="career-category-tag">
            ${escapeGameHTML(job.category)}
          </span>

          <span class="career-salary">
            ${gameGold(job.salary_per_10_energy)}
            <small>/ 10 energi</small>
          </span>
        </div>

        <h3>${escapeGameHTML(job.title)}</h3>

        <p class="career-job-description">
          ${escapeGameHTML(job.description)}
        </p>

        <div class="career-job-requirements">
          <div>
            <span>Level minimum</span>
            <strong>Level ${gameNumber(job.min_level)}</strong>
          </div>

          <div>
            <span>Pendidikan</span>
            <strong>${escapeGameHTML(requiredEducation)}</strong>
          </div>
        </div>

        <button
          class="button ${
            availability.enabled
              ? "button-primary"
              : "button-outline"
          } career-apply-button"
          type="button"
          data-action="apply"
          data-id="${escapeGameHTML(job.id)}"
          ${availability.enabled ? "" : "disabled"}
        >
          ${escapeGameHTML(availability.label)}
        </button>

      </article>
    `;
  }).join("");
}

function renderHistory() {
  if (!workHistory.length) {
    historyContainer.innerHTML = `
      <div class="career-empty">
        <strong>Belum ada riwayat kerja.</strong>
        <p>Hasil sesi kerja akan muncul di sini.</p>
      </div>
    `;

    return;
  }

  historyContainer.innerHTML = workHistory.map((entry) => {
    const job = getJob(entry.job_id);

    return `
      <article class="career-history-item">

        <div class="career-history-icon">▣</div>

        <div class="career-history-info">
          <strong>${escapeGameHTML(job?.title || "Pekerjaan")}</strong>
          <small>${Number(entry.energy_spent)} energi digunakan</small>
        </div>

        <div class="career-history-reward">
          <strong>+${gameNumber(entry.xp_earned)} XP</strong>
          <small>+${gameNumber(entry.gold_earned)} Koin Emas</small>
        </div>

      </article>
    `;
  }).join("");
}

async function loadCareerData() {
  const userId = encodeURIComponent(currentSession.user.id);

  const [
    playerData,
    resourceData,
    jobData,
    playerJobData,
    educationData,
    programData,
    historyData,
    buffData
  ] = await Promise.all([
    loadPlayerData(currentSession),

    getMyResources(currentSession),

    gameRows(
      currentSession,
      "/rest/v1/jobs?select=id,code,title,category,description,min_level,required_education_level,salary_per_10_energy&is_active=eq.true&order=min_level.asc"
    ),

    gameRows(
      currentSession,
      `/rest/v1/player_jobs?select=id,user_id,job_id,status,work_sessions,total_gold_earned,hired_at,ended_at&user_id=eq.${userId}&order=hired_at.desc`
    ),

    gameRows(
      currentSession,
      `/rest/v1/player_education?select=id,program_id,status&user_id=eq.${userId}`
    ),

    gameRows(
      currentSession,
      "/rest/v1/education_programs?select=id,education_level"
    ),

    gameRows(
      currentSession,
      `/rest/v1/work_history?select=id,job_id,energy_spent,xp_earned,gold_earned,created_at&user_id=eq.${userId}&order=created_at.desc&limit=20`
    ),

    gameRPC(currentSession, "get_my_skill_buffs", {})
  ]);

  currentStats = playerData.stats;
  resources = resourceData;
  jobs = jobData;
  playerJobs = playerJobData;
  workHistory = historyData;
  buffs = Array.isArray(buffData) ? buffData : [];

  educationHistory = educationData.map((entry) => {
    const program = programData.find(
      (item) => item.id === entry.program_id
    );

    return {
      ...entry,
      education_level: program?.education_level || null
    };
  });

  renderWallet();
  renderCareerBuff();
  renderEnergy();
  renderActiveJob();
  renderJobs();
  renderHistory();
}

async function applyForJob(jobId) {
  return gameRPC(
    currentSession,
    "apply_for_job",
    {
      p_job_id: jobId
    }
  );
}

async function workNow() {
  if (busy) return;

  if (!resources || resources.energy < 1) {
    showMessage("Energi kamu belum tersedia.", "error");
    return;
  }

  if (!getActiveJob()) {
    showMessage("Pilih pekerjaan terlebih dahulu.", "error");
    return;
  }

  const potentialXP = energyToXP(resources.energy);

  const confirmed = window.confirm(
    `Sesi kerja akan menggunakan ${resources.energy} energi dan menghasilkan sekitar ${potentialXP} XP. Lanjutkan?`
  );

  if (!confirmed) return;

  busy = true;
  renderEnergy();

  try {
    const result = await gameRPC(
      currentSession,
      "work_my_job",
      {}
    );

    await loadCareerData();

    showMessage(
      `Sesi kerja selesai. +${gameNumber(result.xp_earned)} XP dan +${gameNumber(result.gold_earned)} Koin Emas.`,
      "success"
    );

    playSound("success");

  } catch (error) {
    showMessage(friendlyError(error), "error");
    playSound("error");

  } finally {
    busy = false;
    renderEnergy();
  }
}

async function resignFromJob() {
  const confirmed = window.confirm(
    "Kamu yakin ingin mengundurkan diri dari pekerjaan ini?"
  );

  if (!confirmed) return;

  try {
    await gameRPC(
      currentSession,
      "resign_my_job",
      {}
    );

    await loadCareerData();

    showMessage("Kamu berhasil mengundurkan diri.");
    playSound("success");

  } catch (error) {
    showMessage(friendlyError(error), "error");
    playSound("error");
  }
}

function friendlyError(error) {
  const message = String(error?.message || "");

  const errors = {
    NOT_ENOUGH_ENERGY:
      "Energi kamu belum cukup untuk bekerja.",

    JOB_LEVEL_REQUIREMENT:
      "Level pemain belum memenuhi persyaratan pekerjaan.",

    JOB_EDUCATION_REQUIREMENT:
      "Pendidikan yang dibutuhkan belum selesai.",

    JOB_ALREADY_ACTIVE:
      "Kamu sudah memiliki pekerjaan aktif.",

    NO_ACTIVE_JOB:
      "Kamu belum memiliki pekerjaan aktif.",

    JOB_NOT_FOUND:
      "Pekerjaan tidak ditemukan.",

    AUTHENTICATION_REQUIRED:
      "Sesi login tidak valid."
  };

  for (const [code, text] of Object.entries(errors)) {
    if (message.includes(code)) return text;
  }

  return message || "Permintaan karier gagal.";
}

jobsContainer.addEventListener("click", async (event) => {
  const button = event.target.closest(
    "button[data-action='apply']"
  );

  if (!button || button.disabled || busy) return;

  button.disabled = true;
  button.textContent = "Mengirim lamaran...";

  try {
    await applyForJob(button.dataset.id);

    await loadCareerData();

    showMessage("Lamaran diterima. Pekerjaan berhasil diaktifkan.");
    playSound("success");

  } catch (error) {
    showMessage(friendlyError(error), "error");
    playSound("error");

    button.disabled = false;
  }
});

activeJobContainer.addEventListener("click", (event) => {
  const button = event.target.closest(
    "button[data-action='resign']"
  );

  if (button && !button.disabled) {
    resignFromJob();
  }
});

energyContainer.addEventListener("click", (event) => {
  const button = event.target.closest("#work-button");

  if (button && !button.disabled) {
    workNow();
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

async function initializeCareer() {
  try {
    currentSession = await getCurrentSession();

    if (!currentSession?.user) {
      navigate(ROUTES.login);
      return;
    }

    await loadCareerData();

  } catch (error) {
    showMessage(friendlyError(error), "error");

    jobsContainer.innerHTML = `
      <div class="career-empty">
        Career gagal dimuat.
      </div>
    `;
  }
}

initSoundEffects();
initializeCareer();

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

const energyContainer = document.querySelector("#skills-energy");
const buffsContainer = document.querySelector("#skills-buffs");
const skillsContainer = document.querySelector("#skills-grid");
const historyContainer = document.querySelector("#skills-history");
const summaryElement = document.querySelector("#skills-summary");
const messageElement = document.querySelector("#skills-message");
const logoutButton = document.querySelector("#logout-button");

let currentSession = null;
let currentStats = null;
let resources = null;

let catalog = [];
let playerSkills = [];
let buffs = [];
let history = [];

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

function xpRequired(level) {
  return 100 + ((Math.max(1, level) - 1) * 50);
}

function getSkill(skillCode) {
  return playerSkills.find(
    (skill) => skill.skill_code === skillCode
  ) || null;
}

function getCatalog(code) {
  return catalog.find(
    (skill) => skill.code === code
  ) || null;
}

function getBuff(code) {
  return buffs.find(
    (buff) => buff.buff_code === code
  ) || null;
}

function renderEnergy() {
  if (!resources) return;

  const percentage = getEnergyPercentage(resources);
  const potentialXP = energyToXP(resources.energy);

  energyContainer.innerHTML = `
    <div class="energy-panel-top">

      <div class="energy-title">
        <span class="energy-icon">ϟ</span>
        <div>
          <strong>Energi latihan</strong>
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
      <span>+5 kapasitas per level pemain</span>
    </div>

    <div class="energy-xp-preview">
      Potensi XP pemain dari latihan:
      <strong>+${gameNumber(potentialXP)} XP</strong>
    </div>

    <p class="energy-note">
      Setiap latihan akan menggunakan seluruh energi.
      Skill XP dan XP pemain dihitung dari energi yang digunakan.
    </p>
  `;
}

function renderSummary() {
  const total = playerSkills.length;

  const mastered = playerSkills.filter(
    (skill) => Number(skill.skill_level) >= 10
  ).length;

  const totalSkillLevels = playerSkills.reduce(
    (sum, skill) => sum + Number(skill.skill_level || 1),
    0
  );

  summaryElement.innerHTML = `
    <div class="skills-summary-card">
      <span>Jumlah skill</span>
      <strong>${gameNumber(total)}</strong>
    </div>

    <div class="skills-summary-card">
      <span>Skill dikuasai</span>
      <strong>${gameNumber(mastered)}</strong>
    </div>

    <div class="skills-summary-card">
      <span>Total level skill</span>
      <strong>${gameNumber(totalSkillLevels)}</strong>
    </div>
  `;
}

function renderBuffs() {
  if (!buffs.length) {
    buffsContainer.innerHTML = `
      <div class="skill-empty">
        Belum ada buff yang tersedia.
      </div>
    `;

    return;
  }

  const icons = {
    academic_progress: "▤",
    career_income: "✦"
  };

  buffsContainer.innerHTML = buffs.map((buff) => {
    return `
      <article class="skills-buff-card">
        <div class="skills-buff-icon">
          ${icons[buff.buff_code] || "✦"}
        </div>

        <div class="skills-buff-info">
          <strong>${escapeGameHTML(buff.buff_name)}</strong>
          <p>${escapeGameHTML(buff.description)}</p>
        </div>

        <div class="skills-buff-value">
          +${gameNumber(buff.bonus_percent)}%
        </div>
      </article>
    `;
  }).join("");
}

function renderSkills() {
  if (!catalog.length) {
    skillsContainer.innerHTML = `
      <div class="skill-empty">
        Tidak ada skill tersedia.
      </div>
    `;

    return;
  }

  skillsContainer.innerHTML = catalog.map((item) => {
    const playerSkill = getSkill(item.code);

    if (!playerSkill) return "";

    const level = Number(playerSkill.skill_level || 1);
    const xp = Number(playerSkill.skill_xp || 0);

    const mastered = level >= 10;
    const required = xpRequired(level);

    const percentage = mastered
      ? 100
      : Math.min(100, (xp / required) * 100);

    return `
      <article class="skill-card game-card-enter">

        <div class="skill-card-top">
          <span class="skill-category">
            ${escapeGameHTML(item.category)}
          </span>

          <span class="skill-level">
            ${mastered ? "MASTERED" : `LEVEL ${level}`}
          </span>
        </div>

        <h3>${escapeGameHTML(item.name)}</h3>

        <p class="skill-description">
          ${escapeGameHTML(item.description)}
        </p>

        <div class="skill-progress-label">
          <strong>Progres skill</strong>
          <span>
            ${mastered
              ? "Maksimum"
              : `${gameNumber(xp)} / ${gameNumber(required)} XP`}
          </span>
        </div>

        <div class="skill-progress-track">
          <div
            class="skill-progress-fill"
            style="width:${percentage}%"
          ></div>
        </div>

        <div class="skill-total-xp">
          Total Skill XP:
          ${gameNumber(playerSkill.total_skill_xp)}
        </div>

        <div class="skill-buff-description">
          <span>✦</span>
          ${escapeGameHTML(item.buff_description)}
        </div>

        <button
          class="button ${
            mastered ? "button-outline" : "button-primary"
          } skill-train-button"
          type="button"
          data-action="train"
          data-id="${escapeGameHTML(item.code)}"
          ${mastered || resources.energy < 1 || busy ? "disabled" : ""}
        >
          ${mastered ? "Skill maksimum" : "Latih skill →"}
        </button>

      </article>
    `;
  }).join("");
}

function renderHistory() {
  if (!history.length) {
    historyContainer.innerHTML = `
      <div class="skill-empty">
        <strong>Belum ada riwayat latihan.</strong>
        <p>Setiap latihan akan tercatat di sini.</p>
      </div>
    `;

    return;
  }

  historyContainer.innerHTML = history.map((entry) => {
    const skill = getCatalog(entry.skill_code);

    return `
      <article class="skill-history-item">

        <div class="skill-history-icon">✦</div>

        <div class="skill-history-info">
          <strong>${escapeGameHTML(skill?.name || entry.skill_code)}</strong>
          <small>${gameNumber(entry.energy_spent)} energi digunakan</small>
        </div>

        <div class="skill-history-reward">
          <strong>+${gameNumber(entry.skill_xp_earned)} Skill XP</strong>
          <small>+${gameNumber(entry.player_xp_earned)} Player XP</small>
        </div>

      </article>
    `;
  }).join("");
}

async function loadSkillsData() {
  const userId = encodeURIComponent(currentSession.user.id);

  const [
    playerData,
    resourceData,
    catalogData,
    playerSkillData,
    buffData,
    historyData
  ] = await Promise.all([
    loadPlayerData(currentSession),

    getMyResources(currentSession),

    gameRows(
      currentSession,
      "/rest/v1/skill_catalog?select=code,name,category,description,buff_description,sort_order&is_active=eq.true&order=sort_order.asc"
    ),

    gameRows(
      currentSession,
      `/rest/v1/player_skills?select=user_id,skill_code,skill_level,skill_xp,total_skill_xp,updated_at&user_id=eq.${userId}`
    ),

    gameRPC(
      currentSession,
      "get_my_skill_buffs",
      {}
    ),

    gameRows(
      currentSession,
      `/rest/v1/skill_training_history?select=id,skill_code,energy_spent,skill_xp_earned,player_xp_earned,level_before,level_after,created_at&user_id=eq.${userId}&order=created_at.desc&limit=15`
    )
  ]);

  currentStats = playerData.stats;
  resources = resourceData;

  catalog = catalogData;
  playerSkills = playerSkillData;
  buffs = Array.isArray(buffData) ? buffData : [];
  history = historyData;

  renderEnergy();
  renderSummary();
  renderBuffs();
  renderSkills();
  renderHistory();
}

async function trainSkill(skillCode) {
  if (busy) return;

  const skill = getSkill(skillCode);

  if (!skill || Number(skill.skill_level) >= 10) {
    showMessage("Skill sudah mencapai level maksimum.", "error");
    return;
  }

  if (!resources || resources.energy < 1) {
    showMessage("Energi belum tersedia.", "error");
    return;
  }

  const xp = energyToXP(resources.energy);

  const confirmed = window.confirm(
    `Latihan ${skillCode} akan menggunakan seluruh ${resources.energy} energi dan memberikan sekitar ${xp} Player XP serta ${xp} Skill XP. Lanjutkan?`
  );

  if (!confirmed) return;

  busy = true;
  renderSkills();

  try {
    const result = await gameRPC(
      currentSession,
      "train_player_skill",
      {
        p_skill_code: skillCode
      }
    );

    await loadSkillsData();

    showMessage(
      `Latihan selesai. Skill Level ${result.level_before} → ${result.level_after}. +${gameNumber(result.skill_xp_earned)} Skill XP.`,
      "success"
    );

    playSound("success");

  } catch (error) {
    showMessage(friendlyError(error), "error");
    playSound("error");

  } finally {
    busy = false;
    renderSkills();
  }
}

function friendlyError(error) {
  const message = String(error?.message || "");

  const errors = {
    NOT_ENOUGH_ENERGY:
      "Energi belum cukup untuk berlatih.",

    INVALID_SKILL:
      "Skill tidak valid.",

    PLAYER_SKILL_NOT_FOUND:
      "Data skill pemain tidak ditemukan.",

    SKILL_MAX_LEVEL:
      "Skill sudah mencapai level maksimum.",

    AUTHENTICATION_REQUIRED:
      "Sesi login tidak valid."
  };

  for (const [code, text] of Object.entries(errors)) {
    if (message.includes(code)) return text;
  }

  return message || "Latihan skill gagal.";
}

skillsContainer.addEventListener("click", (event) => {
  const button = event.target.closest(
    "button[data-action='train']"
  );

  if (!button || button.disabled) return;

  trainSkill(button.dataset.id);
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

async function initializeSkills() {
  try {
    currentSession = await getCurrentSession();

    if (!currentSession?.user) {
      navigate(ROUTES.login);
      return;
    }

    await loadSkillsData();

  } catch (error) {
    showMessage(friendlyError(error), "error");

    skillsContainer.innerHTML = `
      <div class="skill-empty">
        Skill gagal dimuat.
      </div>
    `;
  }
}

initSoundEffects();
initializeSkills();

import { getCurrentSession } from "./auth.js";
import { loadPlayerData } from "./player-data.js";
import { getCountry } from "./countries.js";
import { gameRows } from "./game-api.js";

const ITEMS = [
  ["⌂", "Dashboard", "/dashboard/"],
  ["◎", "Profil", "/character/"],
  ["▤", "Education", "/education/"],
  ["▣", "Career", "/career/"],
  ["✦", "Skills", "/skills/"],
  ["◇", "Banking", "/banking/"],
  ["▥", "Business", "/business/"],
  ["⌂", "Properties", "/properties/"],
  ["▰", "Vehicles", "/vehicles/"],
  ["▧", "Inventory", "/inventory/"],
  ["♧", "Social", "/social/"],
  ["♛", "Leaderboard", "/leaderboard/"],
  ["⌖", "World", "/world/"]
];

function addStyles() {
  if (document.querySelector("#ls-navigation-style")) return;
  const link = document.createElement("link");
  link.id = "ls-navigation-style";
  link.rel = "stylesheet";
  link.href = "/src/navigation.css";
  document.head.appendChild(link);
}

function buildNavigation() {
  const topbar = document.querySelector(".game-topbar");
  if (!topbar || document.querySelector("#ls-menu-button")) return;

  const title = topbar.querySelector(".topbar-title");
  if (title) {
    const button = document.createElement("button");
    button.id = "ls-menu-button";
    button.className = "ls-menu-button";
    button.type = "button";
    button.setAttribute("aria-label", "Buka menu utama");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = "<span></span><span></span><span></span>";
    title.prepend(button);
  }

  const actions = topbar.querySelector(".topbar-actions");
  if (actions && !actions.querySelector(".ls-settings-button")) {
    const settings = document.createElement("a");
    settings.className = "ls-settings-button";
    settings.href = "/settings/";
    settings.setAttribute("aria-label", "Pengaturan");
    settings.title = "Pengaturan";
    settings.textContent = "⚙";
    actions.appendChild(settings);
  }

  document.querySelectorAll("[data-sound-toggle], .sound-button").forEach((item) => {
    item.remove();
  });

  const overlay = document.createElement("div");
  overlay.id = "ls-menu-overlay";
  overlay.className = "ls-menu-overlay";
  overlay.hidden = true;
  overlay.innerHTML =
    '<button class="ls-menu-backdrop" type="button" aria-label="Tutup menu"></button>' +
    '<aside class="ls-menu-drawer" aria-label="Menu permainan">' +
      '<div class="ls-menu-head"><div class="ls-menu-brand"><img src="/logo.svg" alt=""><span><strong>LIFE SIMULATOR</strong><small>ONLINE WORLD · 0.0.1</small></span></div>' +
      '<button class="ls-menu-close" type="button" aria-label="Tutup menu">×</button></div>' +
      '<div class="ls-menu-caption">NAVIGASI PERMAINAN</div>' +
      '<nav class="ls-menu-links">' +
        ITEMS.map((item) => {
          const active = location.pathname.replace(/\/$/, "") === item[2].replace(/\/$/, "");
          return '<a class="ls-menu-link' + (active ? ' active' : '') + '" href="' + item[2] + '">' +
            '<span class="ls-menu-icon">' + item[0] + '</span><span>' + item[1] + '</span><span class="ls-menu-arrow">›</span></a>';
        }).join("") +
      '</nav>' +
      '<a class="ls-menu-settings" href="/settings/"><span>⚙</span> Pengaturan akun</a>' +
    '</aside>';
  document.body.appendChild(overlay);

  const button = document.querySelector("#ls-menu-button");
  const closeButton = overlay.querySelector(".ls-menu-close");
  const backdrop = overlay.querySelector(".ls-menu-backdrop");

  function closeMenu() {
    overlay.hidden = true;
    button?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("ls-menu-open");
  }

  function openMenu() {
    overlay.hidden = false;
    button?.setAttribute("aria-expanded", "true");
    document.body.classList.add("ls-menu-open");
  }

  button?.addEventListener("click", () => {
    if (overlay.hidden) openMenu();
    else closeMenu();
  });
  closeButton.addEventListener("click", closeMenu);
  backdrop.addEventListener("click", closeMenu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
}

async function applyLanguage() {
  try {
    const session = await getCurrentSession();
    if (!session?.user) return;
    const data = await loadPlayerData(session);
    const id = encodeURIComponent(session.user.id);
    const preferences = await gameRows(
      session,
      "/rest/v1/player_preferences?select=language,language_mode&user_id=eq." + id
    );
    const preference = preferences[0] || { language_mode: "auto" };
    const country = getCountry(data.character?.nationality);
    const automaticLanguage = country.code === "ID" ? "id" : country.code === "TR" ? "tr" : "en";
    const language = preference.language_mode === "manual"
      ? (preference.language || "en")
      : automaticLanguage;
    document.documentElement.lang = language;
    document.documentElement.dataset.language = language;
    document.documentElement.dataset.languageMode = preference.language_mode || "auto";
    window.LIFE_SIMULATOR_LANGUAGE = language;
  } catch {
    document.documentElement.lang = "id";
  }
}

addStyles();
buildNavigation();
applyLanguage();

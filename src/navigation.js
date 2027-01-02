import { getCurrentSession } from "./auth.js";
import { loadPlayerData } from "./player-data.js";
import { getCountry } from "./countries.js";
import { gameRows, getMyResources, gameNumber } from "./game-api.js";
import { applyGameLanguage } from "./i18n.js";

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

function buildWallet(topbar) {
  if (!topbar || document.querySelector("#ls-wallet-display")) return;
  const actions = topbar.querySelector(".topbar-actions");
  if (!actions) return;

  const wallet = document.createElement("a");
  wallet.id = "ls-wallet-display";
  wallet.className = "ls-wallet-display";
  wallet.href = "/banking/";
  wallet.setAttribute("aria-label", "Saldo Koin Emas. Buka Banking.");
  wallet.innerHTML = '<span class="ls-wallet-coin" aria-hidden="true">✦</span><span class="ls-wallet-copy"><small>KOIN EMAS</small><strong id="ls-wallet-balance">Memuat...</strong></span><span class="ls-wallet-arrow" aria-hidden="true">↗</span>';
  actions.prepend(wallet);
}

async function refreshWallet(session) {
  const balance = document.querySelector("#ls-wallet-balance");
  const wallet = document.querySelector("#ls-wallet-display");
  if (!balance || !wallet || !session?.user) return;
  try {
    const resources = await getMyResources(session);
    const nextBalance = gameNumber(resources.gold_coins);
    if (balance.textContent !== nextBalance) {
      balance.textContent = nextBalance;
      wallet.classList.remove("ls-wallet-updated");
      void wallet.offsetWidth;
      wallet.classList.add("ls-wallet-updated");
      window.setTimeout(() => wallet.classList.remove("ls-wallet-updated"), 700);
    }
    wallet.dataset.loaded = "true";
    wallet.title = gameNumber(resources.gold_coins) + " Koin Emas";
  } catch (error) {
    balance.textContent = "Tidak tersedia";
    wallet.title = error?.message || "Saldo gagal dimuat";
    wallet.dataset.error = "true";
  }
}

function buildNavigation() {
  const topbar = document.querySelector(".game-topbar");
  if (!topbar) return;

  buildWallet(topbar);
  let button = document.querySelector("#ls-menu-button");
  const title = topbar.querySelector(".topbar-title");
  if (!button && title) {
    button = document.createElement("button");
    button.id = "ls-menu-button";
    button.className = "ls-menu-button";
    button.type = "button";
    button.setAttribute("aria-label", "Buka menu utama");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = "<span></span><span></span><span></span>";
    title.prepend(button);
  }

  const actions = topbar.querySelector(".topbar-actions");
  if (actions) {
    const existingSettings = actions.querySelector(".ls-settings-button");
    const settings = existingSettings || document.createElement("a");
    settings.className = "ls-settings-button";
    settings.href = "/settings/";
    settings.setAttribute("aria-label", "Pengaturan");
    settings.title = "Pengaturan";
    settings.textContent = "⚙";
    if (!existingSettings) actions.appendChild(settings);

    document.querySelectorAll('a[href]').forEach((item) => {
      if (item === settings) return;
      try {
        const path = new URL(item.href, location.origin).pathname;
        const normalizedPath = path.endsWith("/") ? path.slice(0, -1) : path;
        if (normalizedPath === "/settings") item.remove();
      } catch {}
    });
    actions.querySelectorAll(".ls-settings-button").forEach((item, index) => {
      if (index > 0) item.remove();
    });
  }

  document.querySelectorAll("[data-sound-toggle], .sound-button").forEach((item) => item.remove());

  if (document.querySelector("#ls-menu-overlay")) return;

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
    '</aside>';
  document.body.appendChild(overlay);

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
  button?.addEventListener("click", () => overlay.hidden ? openMenu() : closeMenu());
  closeButton.addEventListener("click", closeMenu);
  backdrop.addEventListener("click", closeMenu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
}

async function applyLanguage(session) {
  try {
    if (!session?.user) return;
    const data = await loadPlayerData(session);
    const id = encodeURIComponent(session.user.id);
    const preferences = await gameRows(
      session,
      "/rest/v1/player_preferences?select=language,language_mode&user_id=eq." + id
    );
    const preference = preferences[0] || { language_mode: "auto" };
    const country = getCountry(data.character?.nationality);
    const automaticLanguage = country.code === "ID" ? "id" : country.code === "TR" ? "tr" : country.code ? "en" : (preference.language || "id");
    const language = preference.language_mode === "manual"
      ? (preference.language || "en")
      : automaticLanguage;
    applyGameLanguage(language);
    document.documentElement.dataset.language = language;
    document.documentElement.dataset.languageMode = preference.language_mode || "auto";
    window.LIFE_SIMULATOR_LANGUAGE = language;
  } catch {
    document.documentElement.lang = "id";
  }
}

async function initNavigation() {
  addStyles();
  buildNavigation();
  try {
    const session = await getCurrentSession();
    if (!session?.user) return;
    await Promise.all([applyLanguage(session), refreshWallet(session)]);
    let walletBusy = false;
    let walletPending = false;
    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      if (walletBusy) {
        walletPending = true;
        return;
      }
      walletBusy = true;
      try {
        do {
          walletPending = false;
          await refreshWallet(session);
        } while (walletPending && document.visibilityState !== "hidden");
      } finally {
        walletBusy = false;
      }
    };
    const walletChannel = typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel("ls-wallet-updates")
      : null;
    walletChannel?.addEventListener("message", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("ls:wallet-refresh", refresh);
    window.setInterval(refresh, 3000);
  } catch {
    document.documentElement.lang = "id";
  }
}

initNavigation();

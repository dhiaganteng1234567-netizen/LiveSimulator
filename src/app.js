import { getCurrentSession } from "./auth.js";
import { APP_URL, ROUTES } from "./config.js";

// Authenticated players stay on the landing page and explicitly open Dashboard.
async function initializeLandingPage() {
  try {
    const session = await getCurrentSession();
    if (!session?.user) return;

    document.querySelectorAll("[data-login-link], [data-register-link]").forEach((link) => {
      link.hidden = true;
    });

    document.querySelectorAll("[data-dashboard-link]").forEach((link) => {
      link.hidden = false;
      link.href = new URL(ROUTES.dashboard, APP_URL).toString();
    });
  } catch {
    // Keep the public landing page usable if session refresh is temporarily unavailable.
  }
}

initializeLandingPage();

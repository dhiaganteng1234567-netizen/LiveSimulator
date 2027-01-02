import { getCurrentSession, logout } from "./auth.js";
import { APP_URL, ROUTES } from "./config.js";

async function updateHomeNavigation() {
  try {
    const session = await getCurrentSession();

    if (!session?.user) return;

    window.location.assign(new URL(ROUTES.dashboard, APP_URL).toString());
    return;

    document.querySelectorAll("[data-login-link]").forEach((link) => {
      link.href = ROUTES.dashboard;
      link.textContent = "Dashboard";
    });

    document.querySelectorAll("[data-register-link]").forEach((link) => {
      link.href = "#logout";
      link.textContent = "Keluar";

      link.addEventListener("click", async (event) => {
        event.preventDefault();

        link.textContent = "Keluar...";

        try {
          await logout();
        } finally {
          window.location.assign(
            new URL(ROUTES.home, APP_URL).toString()
          );
        }
      });
    });
  } catch {
    // Visitors can still explore the public landing page.
  }
}

updateHomeNavigation();

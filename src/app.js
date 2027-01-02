import { getCurrentSession } from "./auth.js";
import { APP_URL, ROUTES } from "./config.js";

async function redirectAuthenticatedHome() {
  try {
    const session = await getCurrentSession();
    if (session?.user) {
      window.location.replace(new URL(ROUTES.dashboard, APP_URL).toString());
    }
  } catch {
    // Keep the public landing page available if session refresh is offline.
  }
}

redirectAuthenticatedHome();

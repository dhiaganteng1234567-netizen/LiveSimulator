import { getCurrentSession } from "./auth.js";
import { APP_URL, ROUTES } from "./config.js";

// Landing page stays visible. Players enter the game using the Dashboard button.
async function checkLandingSession() {
  try {
    await getCurrentSession();
  } catch {
    // Keep the landing page available when the network is unavailable.
  }
}

checkLandingSession();

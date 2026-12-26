const SOUND_STORAGE_KEY = "lsm.settings.sound";

let audioContext = null;

let soundEnabled = true;

function readSoundPreference() {
  try {
    const value = localStorage.getItem(
      SOUND_STORAGE_KEY
    );

    if (value === "false") return false;

    return true;
  } catch {
    return true;
  }
}

soundEnabled = readSoundPreference();

/* ========================================================
   AUDIO CONTEXT
======================================================== */

function getAudioContext() {
  const AudioContextClass =
    window.AudioContext ||
    window.webkitAudioContext;

  if (!AudioContextClass) {
    return null;
  }

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }

  return audioContext;
}

/* ========================================================
   SOUND ENGINE
======================================================== */

export function playSound(type = "click") {
  if (!soundEnabled) return;

  const context = getAudioContext();

  if (!context) return;

  const sounds = {
    click: {
      frequency: 620,
      duration: 0.055,
      volume: 0.035,
      endFrequency: 510
    },

    success: {
      frequency: 520,
      duration: 0.16,
      volume: 0.05,
      endFrequency: 820
    },

    save: {
      frequency: 680,
      duration: 0.12,
      volume: 0.045,
      endFrequency: 900
    },

    error: {
      frequency: 240,
      duration: 0.13,
      volume: 0.035,
      endFrequency: 150
    }
  };

  const config = sounds[type] || sounds.click;

  const oscillator = context.createOscillator();

  const gain = context.createGain();

  oscillator.type = "sine";

  oscillator.frequency.setValueAtTime(
    config.frequency,
    context.currentTime
  );

  oscillator.frequency.exponentialRampToValueAtTime(
    config.endFrequency,
    context.currentTime + config.duration
  );

  gain.gain.setValueAtTime(
    0.0001,
    context.currentTime
  );

  gain.gain.exponentialRampToValueAtTime(
    config.volume,
    context.currentTime + 0.012
  );

  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    context.currentTime + config.duration
  );

  oscillator.connect(gain);

  gain.connect(context.destination);

  oscillator.start();

  oscillator.stop(
    context.currentTime + config.duration + 0.02
  );
}

/* ========================================================
   SOUND SETTINGS
======================================================== */

function updateSoundButtons() {
  document
    .querySelectorAll("[data-sound-toggle]")
    .forEach((button) => {

      button.setAttribute(
        "aria-pressed",
        String(soundEnabled)
      );

      button.textContent = soundEnabled
        ? "♫ Sound ON"
        : "♫ Sound OFF";

      button.classList.toggle(
        "sound-disabled",
        !soundEnabled
      );
    });
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);

  try {
    localStorage.setItem(
      SOUND_STORAGE_KEY,
      String(soundEnabled)
    );
  } catch {
    // Sound still works for the current page.
  }

  updateSoundButtons();
}

export function initSoundEffects() {
  updateSoundButtons();

  document
    .querySelectorAll("[data-sound-toggle]")
    .forEach((button) => {

      button.addEventListener("click", () => {
        setSoundEnabled(!soundEnabled);

        if (soundEnabled) {
          playSound("success");
        }
      });

    });

  // Global interface click effects.
  document.addEventListener("click", (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const control = target.closest(
      "button, a, [role='button']"
    );

    if (!control) return;

    if (
      control.disabled ||
      control.hasAttribute("aria-disabled") ||
      control.dataset.noSound === "true" ||
      control.hasAttribute("data-sound-toggle")
    ) {
      return;
    }

    playSound("click");
  }, true);
}

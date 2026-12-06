const AUDIO_STORAGE_KEY = "silo-heliostat.audio.v1";

const DEFAULTS = Object.freeze({
  masterVolume: 0.75,
  musicVolume: 0.35,
  effectsVolume: 0.65,
  muted: false,
});

function clampVolume(value, fallback) {
  return Number.isFinite(value) && value >= 0 && value <= 1
    ? value
    : fallback;
}

export function createAudioManager(storage, { onNotice = () => {} } = {}) {
  let preferences = { ...DEFAULTS };
  let context = null;
  let musicTimer = null;
  let musicStep = 0;
  let initialized = false;

  function notify(message) {
    onNotice({ type: "warning", message });
  }

  if (storage === undefined) {
    try {
      storage = window.localStorage;
    } catch (error) {
      storage = null;
      console.warn("Audio settings storage is unavailable.", error);
      notify("Audio settings could not be accessed. Defaults are in use.");
    }
  }

  function loadPreferences() {
    if (!storage) {
      return;
    }

    let serialized;
    try {
      serialized = storage.getItem(AUDIO_STORAGE_KEY);
    } catch (error) {
      console.warn("Audio settings could not be read.", error);
      notify("Audio settings could not be loaded. Defaults are in use.");
      return;
    }

    if (serialized === null || serialized === undefined) {
      return;
    }

    let saved;
    try {
      saved = JSON.parse(serialized);
    } catch (error) {
      console.warn("Saved audio settings are not valid JSON.", error);
      notify("Audio settings could not be loaded. Defaults are in use.");
      return;
    }

    if (
      !saved ||
      typeof saved !== "object" ||
      Array.isArray(saved) ||
      saved.version !== 1
    ) {
      console.warn("Saved audio settings have an unsupported format.");
      notify("Audio settings could not be loaded. Defaults are in use.");
      return;
    }

    preferences = {
      masterVolume: clampVolume(saved.masterVolume, DEFAULTS.masterVolume),
      musicVolume: clampVolume(saved.musicVolume, DEFAULTS.musicVolume),
      effectsVolume: clampVolume(saved.effectsVolume, DEFAULTS.effectsVolume),
      muted: typeof saved.muted === "boolean"
        ? saved.muted
        : DEFAULTS.muted,
    };
  }

  function savePreferences() {
    if (!storage) {
      notify("Audio settings could not be saved.");
      return false;
    }

    try {
      storage.setItem(AUDIO_STORAGE_KEY, JSON.stringify({
        version: 1,
        ...preferences,
      }));
      return true;
    } catch (error) {
      console.warn("Audio settings could not be saved.", error);
      notify("Audio settings could not be saved.");
      return false;
    }
  }

  loadPreferences();

  function ensureContext() {
    if (context) {
      if (context.state === "suspended") {
        context.resume();
      }
      return context;
    }

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }

    context = new AudioContextClass();
    initialized = true;
    return context;
  }

  function effectiveVolume(categoryVolume) {
    if (preferences.muted) {
      return 0;
    }
    return preferences.masterVolume * categoryVolume;
  }

  function scheduleTone({
    frequency,
    duration,
    category = "effects",
    volume = 0.12,
    delay = 0,
    type = "sine",
  }) {
    const audio = ensureContext();
    if (!audio) {
      return;
    }

    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const categoryVolume = category === "music"
      ? preferences.musicVolume
      : preferences.effectsVolume;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(
      effectiveVolume(categoryVolume) * volume,
      start,
    );
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function playMusicStep() {
    if (!context || preferences.muted) {
      return;
    }
    const notes = [220, 277.18, 329.63, 246.94, 196, 246.94, 329.63, 277.18];
    scheduleTone({
      frequency: notes[musicStep % notes.length],
      duration: 0.38,
      category: "music",
      volume: 0.09,
      type: "triangle",
    });
    musicStep += 1;
  }

  function startMusic() {
    ensureContext();
    if (!context || musicTimer) {
      return;
    }
    playMusicStep();
    musicTimer = window.setInterval(playMusicStep, 520);
  }

  function stopMusic() {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function initialize() {
    ensureContext();
    startMusic();
  }

  function playEffect(effect) {
    ensureContext();
    if (preferences.muted) {
      return;
    }

    const effects = {
      button: () => scheduleTone({ frequency: 420, duration: 0.08, volume: 0.08 }),
      levelSelect: () => scheduleTone({ frequency: 520, duration: 0.12, volume: 0.10 }),
      coin: () => scheduleTone({ frequency: 440, duration: 0.10, volume: 0.11 }),
      gem: () => scheduleTone({ frequency: 660, duration: 0.15, volume: 0.12 }),
      bonus: () => {
        scheduleTone({ frequency: 880, duration: 0.16, volume: 0.12 });
        scheduleTone({ frequency: 1320, duration: 0.12, volume: 0.08, delay: 0.08 });
      },
      jump: () => scheduleTone({ frequency: 310, duration: 0.12, volume: 0.08, type: "triangle" }),
      land: () => scheduleTone({ frequency: 145, duration: 0.07, volume: 0.07, type: "triangle" }),
      playerAttack: () => scheduleTone({ frequency: 250, duration: 0.09, volume: 0.1, type: "triangle" }),
      enemyHit: () => scheduleTone({ frequency: 185, duration: 0.1, volume: 0.11, type: "square" }),
      enemyDefeated: () => scheduleTone({ frequency: 360, duration: 0.16, volume: 0.1, type: "triangle" }),
      damage: () => scheduleTone({ frequency: 145, duration: 0.22, volume: 0.16, type: "sawtooth" }),
      enemyCollision: () => scheduleTone({ frequency: 110, duration: 0.18, volume: 0.14, type: "square" }),
      hazardWarning: () => {
        scheduleTone({ frequency: 294, duration: 0.09, volume: 0.1, type: "triangle" });
        scheduleTone({ frequency: 294, duration: 0.09, volume: 0.1, delay: 0.14, type: "triangle" });
      },
      hazardActivate: () => scheduleTone({ frequency: 92, duration: 0.2, volume: 0.15, type: "square" }),
      powerUp: () => {
        scheduleTone({ frequency: 523.25, duration: 0.12, volume: 0.11, type: "triangle" });
        scheduleTone({ frequency: 783.99, duration: 0.16, volume: 0.1, delay: 0.08, type: "triangle" });
      },
      switch: () => {
        scheduleTone({ frequency: 392, duration: 0.1, volume: 0.1, type: "square" });
        scheduleTone({ frequency: 587.33, duration: 0.12, volume: 0.08, delay: 0.07, type: "triangle" });
      },
      doorOpen: () => scheduleTone({ frequency: 220, duration: 0.2, volume: 0.11, type: "triangle" }),
      doorClose: () => scheduleTone({ frequency: 130, duration: 0.16, volume: 0.1, type: "square" }),
      elevator: () => {
        scheduleTone({ frequency: 180, duration: 0.18, volume: 0.1, type: "triangle" });
        scheduleTone({ frequency: 270, duration: 0.14, volume: 0.08, delay: 0.12, type: "triangle" });
      },
      checkpoint: () => {
        scheduleTone({ frequency: 523.25, duration: 0.12, volume: 0.1, type: "triangle" });
        scheduleTone({ frequency: 659.25, duration: 0.18, volume: 0.09, delay: 0.1, type: "triangle" });
      },
      shieldBlock: () => {
        scheduleTone({ frequency: 280, duration: 0.08, volume: 0.1, type: "square" });
        scheduleTone({ frequency: 420, duration: 0.12, volume: 0.09, delay: 0.06, type: "triangle" });
      },
      bossIntro: () => {
        scheduleTone({ frequency: 82, duration: 0.46, volume: 0.18, type: "triangle" });
        scheduleTone({ frequency: 123, duration: 0.38, volume: 0.14, delay: 0.18, type: "triangle" });
      },
      bossHit: () => scheduleTone({ frequency: 96, duration: 0.16, volume: 0.16, type: "square" }),
      bossGroundSlam: () => {
        scheduleTone({ frequency: 68, duration: 0.3, volume: 0.2, type: "sawtooth" });
        scheduleTone({ frequency: 138, duration: 0.18, volume: 0.12, delay: 0.06, type: "square" });
      },
      bossGrainBurst: () => {
        scheduleTone({ frequency: 150, duration: 0.24, volume: 0.16, type: "triangle" });
        scheduleTone({ frequency: 225, duration: 0.2, volume: 0.12, delay: 0.08 });
      },
      bossDefeated: () => {
        scheduleTone({ frequency: 392, duration: 0.22, volume: 0.14, type: "triangle" });
        scheduleTone({ frequency: 523.25, duration: 0.24, volume: 0.14, delay: 0.14, type: "triangle" });
        scheduleTone({ frequency: 659.25, duration: 0.38, volume: 0.14, delay: 0.28 });
      },
      levelComplete: () => {
        scheduleTone({ frequency: 440, duration: 0.18, volume: 0.12 });
        scheduleTone({ frequency: 554.37, duration: 0.18, volume: 0.12, delay: 0.12 });
        scheduleTone({ frequency: 659.25, duration: 0.28, volume: 0.12, delay: 0.24 });
      },
      gameOver: () => {
        scheduleTone({ frequency: 220, duration: 0.24, volume: 0.14, type: "triangle" });
        scheduleTone({ frequency: 164.81, duration: 0.32, volume: 0.14, type: "triangle", delay: 0.18 });
      },
    };

    if (effects[effect]) {
      effects[effect]();
    }
  }

  function setPreferences(nextPreferences) {
    preferences = {
      masterVolume: clampVolume(
        nextPreferences.masterVolume,
        preferences.masterVolume,
      ),
      musicVolume: clampVolume(
        nextPreferences.musicVolume,
        preferences.musicVolume,
      ),
      effectsVolume: clampVolume(
        nextPreferences.effectsVolume,
        preferences.effectsVolume,
      ),
      muted: typeof nextPreferences.muted === "boolean"
        ? nextPreferences.muted
        : preferences.muted,
    };
    return savePreferences();
  }

  function cleanup() {
    stopMusic();
    if (context && context.state !== "closed") {
      context.close();
      context = null;
    }
  }

  return {
    initialize,
    startMusic,
    stopMusic,
    playEffect,
    setPreferences,
    cleanup,
    get state() {
      return { ...preferences, initialized };
    },
  };
}

const AUDIO_STORAGE_KEY = "silo-heliostat.audio.v1";

const DEFAULTS = Object.freeze({
  masterVolume: 0.75,
  musicVolume: 0.35,
  effectsVolume: 0.65,
  muted: false,
});

const MUSIC_TRACKS = Object.freeze({
  menu: Object.freeze({
    notes: [196, 246.94, 293.66, 246.94, 174.61, 220, 261.63, 220],
    interval: 680,
    duration: 0.52,
    volume: 0.075,
  }),
  gameplay: Object.freeze({
    notes: [220, 277.18, 329.63, 246.94, 196, 246.94, 329.63, 277.18],
    interval: 520,
    duration: 0.36,
    volume: 0.09,
  }),
  boss: Object.freeze({
    notes: [82.41, 110, 98, 73.42, 87.31, 116.54, 98, 73.42],
    interval: 420,
    duration: 0.3,
    volume: 0.085,
  }),
  victory: Object.freeze({
    notes: [261.63, 329.63, 392, 523.25, 392, 440, 523.25, 659.25],
    interval: 560,
    duration: 0.42,
    volume: 0.075,
  }),
});

const EFFECT_COOLDOWNS_MS = Object.freeze({
  button: 45,
  levelSelect: 70,
  coin: 45,
  gem: 55,
  bonus: 65,
  jump: 65,
  land: 75,
  playerAttack: 70,
  enemyHit: 55,
  enemyDefeated: 90,
  damage: 120,
  hazardWarning: 140,
  hazardActivate: 100,
  powerUp: 100,
  switch: 60,
  doorOpen: 60,
  doorClose: 60,
  elevator: 80,
  checkpoint: 120,
  shieldBlock: 70,
  bossIntro: 100,
  bossHit: 55,
  bossGroundSlam: 100,
  bossGrainBurst: 100,
  bossDefeated: 120,
  respawn: 120,
  levelComplete: 100,
  campaignComplete: 120,
  gameOver: 120,
});

const MAX_ACTIVE_EFFECT_VOICES = 12;
const MAX_ACTIVE_MUSIC_VOICES = 3;
const MUSIC_TRANSITION_SECONDS = 0.12;

function clampVolume(value, fallback) {
  return Number.isFinite(value) && value >= 0 && value <= 1
    ? value
    : fallback;
}

export function createAudioManager(storage, { onNotice = () => {} } = {}) {
  let preferences = { ...DEFAULTS };
  let context = null;
  let musicOutput = null;
  let effectsOutput = null;
  let musicTimer = null;
  let musicSession = null;
  let musicStep = 0;
  let initialized = false;
  let audioUnavailable = false;
  let audioFailureReported = false;
  let resumePending = false;
  const activeEffectVoices = new Set();
  const activeMusicVoices = new Set();
  const lastEffectAt = new Map();
  const reportedAudioFailures = new Set();
  let effectHandlers = null;

  function notify(message) {
    onNotice({ type: "warning", message });
  }

  function reportAudioFailure(message, error) {
    if (!reportedAudioFailures.has(message)) {
      reportedAudioFailures.add(message);
      console.warn(message, error);
    }
    if (!audioFailureReported) {
      audioFailureReported = true;
      notify("Audio playback is unavailable. Gameplay will continue without sound.");
    }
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

  function effectiveVolume(categoryVolume) {
    if (preferences.muted) {
      return 0;
    }
    return preferences.masterVolume * categoryVolume;
  }

  function requestContextResume(audio) {
    if (
      audio.state !== "suspended" ||
      typeof audio.resume !== "function" ||
      resumePending
    ) {
      return;
    }

    resumePending = true;
    let result;
    try {
      result = audio.resume();
    } catch (error) {
      resumePending = false;
      reportAudioFailure("The Web Audio context could not be resumed.", error);
      return;
    }

    if (result && typeof result.then === "function") {
      result.then(
        () => {
          resumePending = false;
        },
        (error) => {
          resumePending = false;
          reportAudioFailure("The Web Audio context could not be resumed.", error);
        },
      );
    } else {
      resumePending = false;
    }
  }

  function ensureContext() {
    if (audioUnavailable) {
      return null;
    }

    if (context && context.state !== "closed") {
      requestContextResume(context);
      return context;
    }

    if (context) {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
      }
      musicTimer = null;
      musicSession = null;
      activeMusicVoices.clear();
      activeEffectVoices.clear();
      initialized = false;
      resumePending = false;
    }
    context = null;
    musicOutput = null;
    effectsOutput = null;
    const AudioContextClass = typeof window === "undefined"
      ? null
      : window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      audioUnavailable = true;
      reportAudioFailure("Web Audio is not supported by this browser.");
      return null;
    }

    let candidate = null;
    try {
      candidate = new AudioContextClass();
      const nextMusicOutput = candidate.createGain();
      const nextEffectsOutput = candidate.createGain();
      nextMusicOutput.gain.setValueAtTime(
        effectiveVolume(preferences.musicVolume),
        candidate.currentTime,
      );
      nextEffectsOutput.gain.setValueAtTime(
        effectiveVolume(preferences.effectsVolume),
        candidate.currentTime,
      );
      nextMusicOutput.connect(candidate.destination);
      nextEffectsOutput.connect(candidate.destination);
      context = candidate;
      musicOutput = nextMusicOutput;
      effectsOutput = nextEffectsOutput;
      initialized = true;
      requestContextResume(context);
      return context;
    } catch (error) {
      audioUnavailable = true;
      if (candidate && typeof candidate.close === "function") {
        try {
          const closeResult = candidate.close();
          if (closeResult && typeof closeResult.catch === "function") {
            closeResult.catch((closeError) => {
              console.warn("The failed Web Audio context could not be closed.", closeError);
            });
          }
        } catch (closeError) {
          console.warn("The failed Web Audio context could not be closed.", closeError);
        }
      }
      reportAudioFailure("The Web Audio context could not be created.", error);
      return null;
    }
  }

  function updateOutputVolume(output, categoryVolume) {
    if (!context || !output) {
      return;
    }

    try {
      const parameter = output.gain;
      const now = context.currentTime;
      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(parameter.value, now);
      parameter.linearRampToValueAtTime(
        effectiveVolume(categoryVolume),
        now + 0.04,
      );
    } catch (error) {
      reportAudioFailure("Audio volume could not be updated.", error);
    }
  }

  function scheduleTone({
    frequency,
    duration,
    category = "effects",
    volume = 0.12,
    delay = 0,
    type = "sine",
    session = null,
  }) {
    const audio = ensureContext();
    const isMusic = category === "music";
    const activeVoices = isMusic ? activeMusicVoices : activeEffectVoices;
    const maxVoices = isMusic
      ? MAX_ACTIVE_MUSIC_VOICES
      : MAX_ACTIVE_EFFECT_VOICES;
    const output = isMusic ? session?.output : effectsOutput;
    const categoryVolume = isMusic
      ? preferences.musicVolume
      : preferences.effectsVolume;
    if (
      !audio ||
      !output ||
      activeVoices.size >= maxVoices ||
      effectiveVolume(categoryVolume) === 0 ||
      (isMusic && (session !== musicSession || session.closing))
    ) {
      return false;
    }

    let oscillator = null;
    let gain = null;
    let voice = null;
    try {
      const start = audio.currentTime + delay;
      oscillator = audio.createOscillator();
      gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(Math.max(volume, 0.001), start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(output);
      voice = { oscillator, gain, session };
      activeVoices.add(voice);
      session?.voices.add(voice);
      oscillator.onended = () => {
        activeVoices.delete(voice);
        session?.voices.delete(voice);
        try {
          oscillator.disconnect();
          gain.disconnect();
          if (session?.closing && session.voices.size === 0) {
            session.output.disconnect();
          }
        } catch (error) {
          reportAudioFailure("An audio voice could not be released.", error);
        }
      };
      oscillator.start(start);
      oscillator.stop(start + duration);
      return true;
    } catch (error) {
      if (voice) {
        activeVoices.delete(voice);
        session?.voices.delete(voice);
      }
      try {
        oscillator?.disconnect();
        gain?.disconnect();
      } catch (cleanupError) {
        console.warn("A failed audio voice could not be released.", cleanupError);
      }
      reportAudioFailure("A sound could not be played.", error);
      return false;
    }
  }

  function playMusicStep(session) {
    if (
      !context ||
      session !== musicSession ||
      session.closing ||
      effectiveVolume(preferences.musicVolume) === 0
    ) {
      return;
    }
    const track = MUSIC_TRACKS[session.track];
    scheduleTone({
      frequency: track.notes[musicStep % track.notes.length],
      duration: track.duration,
      category: "music",
      volume: track.volume,
      type: "triangle",
      session,
    });
    musicStep += 1;
  }

  function releaseMusicSession(session, fadeDuration) {
    if (!session || session.closing || !context) {
      return;
    }

    session.closing = true;
    const now = context.currentTime;
    try {
      const parameter = session.output.gain;
      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(parameter.value, now);
      if (fadeDuration > 0) {
        parameter.linearRampToValueAtTime(0, now + fadeDuration);
      } else {
        parameter.setValueAtTime(0, now);
      }
      for (const voice of session.voices) {
        voice.oscillator.stop(now + fadeDuration);
      }
      if (session.voices.size === 0) {
        session.output.disconnect();
      }
    } catch (error) {
      reportAudioFailure("Background music could not be stopped cleanly.", error);
    }
  }

  function startMusic(track = "gameplay") {
    if (!Object.prototype.hasOwnProperty.call(MUSIC_TRACKS, track)) {
      console.warn(`Unknown background music track "${track}".`);
      return false;
    }

    const audio = ensureContext();
    if (!audio) {
      return false;
    }
    if (musicSession?.track === track && musicTimer !== null) {
      return true;
    }
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
    const previousSession = musicSession;
    if (previousSession) {
      releaseMusicSession(previousSession, MUSIC_TRANSITION_SECONDS);
    }

    try {
      const output = audio.createGain();
      const session = {
        track,
        output,
        voices: new Set(),
        closing: false,
      };
      const now = audio.currentTime;
      output.gain.setValueAtTime(previousSession ? 0 : 1, now);
      if (previousSession) {
        output.gain.linearRampToValueAtTime(
          1,
          now + MUSIC_TRANSITION_SECONDS,
        );
      }
      output.connect(musicOutput);
      musicSession = session;
      musicStep = 0;
      playMusicStep(session);
      musicTimer = window.setInterval(
        () => playMusicStep(session),
        MUSIC_TRACKS[track].interval,
      );
      return true;
    } catch (error) {
      musicSession = null;
      reportAudioFailure("Background music could not be started.", error);
      return false;
    }
  }

  function stopMusic(fadeDuration = MUSIC_TRANSITION_SECONDS) {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
    const session = musicSession;
    musicSession = null;
    releaseMusicSession(session, fadeDuration);
  }

  function initialize(track = "menu") {
    if (!ensureContext()) {
      return false;
    }
    return startMusic(track);
  }

  function createEffectHandlers() {
    return {
      button: () => scheduleTone({ frequency: 420, duration: 0.08, volume: 0.08 }),
      levelSelect: () => scheduleTone({ frequency: 520, duration: 0.12, volume: 0.1 }),
      coin: () => scheduleTone({ frequency: 440, duration: 0.1, volume: 0.11 }),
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
      campaignComplete: () => {
        scheduleTone({ frequency: 392, duration: 0.22, volume: 0.13, type: "triangle" });
        scheduleTone({ frequency: 523.25, duration: 0.24, volume: 0.13, delay: 0.12, type: "triangle" });
        scheduleTone({ frequency: 659.25, duration: 0.34, volume: 0.13, delay: 0.24, type: "triangle" });
        scheduleTone({ frequency: 783.99, duration: 0.42, volume: 0.12, delay: 0.38, type: "triangle" });
      },
      gameOver: () => {
        scheduleTone({ frequency: 220, duration: 0.24, volume: 0.14, type: "triangle" });
        scheduleTone({ frequency: 164.81, duration: 0.32, volume: 0.14, type: "triangle", delay: 0.18 });
      },
      respawn: () => {
        scheduleTone({ frequency: 392, duration: 0.12, volume: 0.1, type: "triangle" });
        scheduleTone({ frequency: 523.25, duration: 0.16, volume: 0.1, delay: 0.08, type: "triangle" });
      },
    };
  }

  function playEffect(effect) {
    const audio = ensureContext();
    if (!audio || effectiveVolume(preferences.effectsVolume) === 0) {
      return false;
    }

    if (!effectHandlers) {
      effectHandlers = createEffectHandlers();
    }
    if (!Object.prototype.hasOwnProperty.call(effectHandlers, effect)) {
      console.warn(`Unknown sound effect "${effect}".`);
      return false;
    }
    const play = effectHandlers[effect];
    const now = typeof performance === "undefined"
      ? Date.now()
      : performance.now();
    const cooldown = EFFECT_COOLDOWNS_MS[effect] ?? 60;
    if (now - (lastEffectAt.get(effect) ?? Number.NEGATIVE_INFINITY) < cooldown) {
      return false;
    }
    if (activeEffectVoices.size >= MAX_ACTIVE_EFFECT_VOICES) {
      return false;
    }
    lastEffectAt.set(effect, now);
    play();
    return true;
  }

  function setPreferences(nextPreferences) {
    if (
      !nextPreferences ||
      typeof nextPreferences !== "object" ||
      Array.isArray(nextPreferences)
    ) {
      console.warn("Audio preferences must be provided as an object.");
      return false;
    }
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
    updateOutputVolume(musicOutput, preferences.musicVolume);
    updateOutputVolume(effectsOutput, preferences.effectsVolume);
    return savePreferences();
  }

  function cleanup() {
    stopMusic(0);
    for (const voice of activeEffectVoices) {
      try {
        voice.oscillator.stop();
      } catch (error) {
        console.warn("An audio effect could not be stopped during cleanup.", error);
      }
    }
    activeEffectVoices.clear();
    activeMusicVoices.clear();
    lastEffectAt.clear();
    reportedAudioFailures.clear();
    const closingContext = context;
    context = null;
    musicOutput = null;
    effectsOutput = null;
    initialized = false;
    resumePending = false;
    if (closingContext && closingContext.state !== "closed") {
      try {
        const closeResult = closingContext.close();
        if (closeResult && typeof closeResult.catch === "function") {
          closeResult.catch((error) => {
            reportAudioFailure("The Web Audio context could not be closed.", error);
          });
        }
      } catch (error) {
        reportAudioFailure("The Web Audio context could not be closed.", error);
      }
    }
    audioUnavailable = false;
    audioFailureReported = false;
  }

  return {
    initialize,
    startMusic,
    stopMusic,
    playEffect,
    setPreferences,
    cleanup,
    get state() {
      return {
        ...preferences,
        initialized,
        musicTrack: musicSession?.track ?? null,
      };
    },
  };
}

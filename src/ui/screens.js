import { GAME_STATES } from "../config.js";
import { LEVELS } from "../core/levelData.js";
import { getLevelDifficulty } from "../entities/enemyConfig.js";

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }

  return element;
}

function createButton(label, className, onClick) {
  const button = createElement("button", `button ${className}`, label);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function createControlItem(label, keys) {
  const item = createElement("li");
  item.append(createElement("span", "", label), createElement("kbd", "", keys));
  return item;
}

function createAudioSettingsScreen({
  preferences,
  onSetAudioPreferences,
  onReturn,
  returnLabel,
}) {
  const section = createElement("div", "audio-settings-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", "Audio"));
  const title = createElement("h1", "screen-title", "Sound settings");
  title.id = "screen-title";
  copy.append(title);

  const controls = createElement("div", "audio-control-list");
  const sliderConfigs = [
    ["masterVolume", "Master volume"],
    ["musicVolume", "Music volume"],
    ["effectsVolume", "Sound effects"],
  ];

  for (const [key, label] of sliderConfigs) {
    const row = createElement("label", "audio-control");
    row.append(createElement("span", "audio-control-label", label));
    const value = createElement(
      "output",
      "audio-control-value",
      `${Math.round(preferences[key] * 100)}%`,
    );
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.step = "1";
    slider.value = String(Math.round(preferences[key] * 100));
    slider.setAttribute("aria-label", label);
    slider.addEventListener("input", () => {
      const nextValue = Number(slider.value) / 100;
      value.textContent = `${slider.value}%`;
      preferences[key] = nextValue;
      onSetAudioPreferences({ ...preferences });
    });
    row.append(value, slider);
    controls.append(row);
  }
  copy.append(controls);

  const action = createElement("div", "screen-action");
  const muteButton = createButton(
    preferences.muted ? "Unmute" : "Mute",
    "button--secondary",
    () => {
      const muted = !preferences.muted;
      preferences.muted = muted;
      muteButton.textContent = muted ? "Unmute" : "Mute";
      muteButton.setAttribute("aria-pressed", String(muted));
      onSetAudioPreferences({ ...preferences, muted });
    },
  );
  muteButton.setAttribute("aria-pressed", String(preferences.muted));
  action.append(muteButton);
  action.append(createButton(returnLabel, "button--secondary", onReturn));

  section.append(copy, action);
  return section;
}

function createLevelSelectScreen({
  progress,
  onSelectLevel,
  onReturnToTitle,
}) {
  const section = createElement("div", "level-select-card");
  section.setAttribute("aria-label", "Level selection");

  const header = createElement("div", "level-select-header");
  header.append(
    createElement("p", "eyebrow", "Campaign map"),
    createElement("h1", "screen-title", "Select a level"),
  );
  section.append(header);

  const grid = createElement("div", "level-grid");
  for (const level of LEVELS) {
    const unlocked = level.id <= progress.highestUnlockedLevel;
    const completed = progress.completedLevelIds.includes(level.id);
    const card = createElement("button", "level-card");
    card.type = "button";
    card.disabled = !unlocked;
    card.setAttribute(
      "aria-label",
      `Level ${level.id}: ${level.name}${unlocked ? "" : ", locked"}${completed ? ", completed" : ""}`,
    );

    card.append(
      createElement("span", "level-card-number", `L${level.id}`),
      createElement("span", "level-card-name", level.name),
    );

    const difficulty = getLevelDifficulty(level.id).tier;
    const status = completed
      ? `Completed · ${difficulty}${progress.bestScores[level.id] !== undefined ? ` · Best ${progress.bestScores[level.id]}` : ""}`
      : unlocked
        ? `Unlocked · ${difficulty}`
        : `Locked · ${difficulty}`;
    card.append(createElement("span", "level-card-status", status));

    if (unlocked) {
      card.addEventListener("click", () => onSelectLevel(level.id));
    }
    grid.append(card);
  }
  section.append(grid);

  const footer = createElement("div", "level-select-footer");
  footer.append(
    createButton("Back to title", "button--secondary", onReturnToTitle),
  );
  section.append(footer);
  return section;
}

function createTitleScreen({
  onStart,
  onContinue,
  onOpenLevelSelect,
  onOpenAudioSettings,
  onOpenAbout,
  onResetProgress,
  hasSavedProgress,
  progress,
}) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(
    createElement("p", "eyebrow", "A quiet puzzle in the grainworks"),
  );

  const title = createElement("h1", "screen-title", "Silo-Chute Heliostat");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      "Turn the mirrors. Catch the sunlight. Guide it through a maze of grain and steel before the day runs out.",
    ),
  );

  const controls = createElement("ul", "control-strip");
  controls.append(
    createControlItem("Move", "A / D"),
    createControlItem("Jump", "SPACE"),
    createControlItem("Attack", "J / X"),
    createControlItem("Interact", "E"),
  );
  copy.append(controls);

  const action = createElement("div", "screen-action");
  action.append(createButton("Start game", "button--primary", onStart));
  const savedProgressAvailable = hasSavedProgress();
  if (savedProgressAvailable) {
    action.append(
      createButton(
        progress.campaignCompleted ? "View completion" : "Continue",
        "button--secondary",
        onContinue,
      ),
    );
  }
  action.append(createButton("Level select", "button--secondary", onOpenLevelSelect));
  action.append(createButton("Audio settings", "button--secondary", onOpenAudioSettings));
  action.append(createButton("About & controls", "button--secondary", onOpenAbout));
  action.append(createButton("Reset progress", "button--secondary", onResetProgress));
  const actionNote = progress.campaignCompleted
    ? "Campaign complete · replay any unlocked level"
    : savedProgressAvailable
      ? `Level ${progress.highestUnlockedLevel} unlocked · ${progress.highestCompletedLevel} completed`
      : "A new shift awaits";
  action.append(createElement("span", "action-note", actionNote));

  section.append(copy, action);
  return section;
}

function createAboutScreen(onReturnToTitle) {
  const section = createElement("div", "screen-card about-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", "About the game"));
  const title = createElement("h1", "screen-title", "Silo-Chute Heliostat");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      "Guide sunlight through a quiet grainworks, explore ten levels, and uncover switches, elevators, power-ups, and the final guardian.",
    ),
  );
  const controls = createElement("ul", "control-strip");
  controls.append(
    createControlItem("Move", "A / D"),
    createControlItem("Jump", "SPACE"),
    createControlItem("Attack", "J / X"),
    createControlItem("Interact", "E"),
    createControlItem("Pause", "ESC / P"),
  );
  copy.append(controls);

  const action = createElement("div", "screen-action");
  action.append(
    createButton("Back to title", "button--secondary", onReturnToTitle),
  );
  section.append(copy, action);
  return section;
}

function createPauseScreen({
  onResume,
  onRestartLevel,
  onOpenAudioSettings,
  onReturnToTitle,
}) {
  const section = createElement("div", "screen-card pause-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", "Game paused"));
  const title = createElement("h1", "screen-title", "Take a breath");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      "The world and temporary effects are paused. Restarting or leaving will ask before discarding progress from this level.",
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(createButton("Resume", "button--primary", onResume));
  action.append(
    createButton("Restart level", "button--secondary", onRestartLevel),
  );
  action.append(
    createButton("Audio settings", "button--secondary", onOpenAudioSettings),
  );
  action.append(
    createButton("Return to main menu", "button--secondary", onReturnToTitle),
  );

  section.append(copy, action);
  return section;
}

function createPlaceholderScreen(onReturnToTitle, level) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", `Level ${level.id} · ${level.name}`));

  const title = createElement("h1", "screen-title", "The first light is near");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      "Move across the world, collect coins and gems, avoid patrolling enemies, and attack with J or X. Power-ups provide temporary boosts, protection, healing, and extra score.",
    ),
  );
  copy.append(
    createElement(
      "span",
      "placeholder-tag",
      `${getLevelDifficulty(level.id).tier} · Environment test`,
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(
    createButton("Return to title", "button--secondary", onReturnToTitle),
  );

  section.append(copy, action);
  return section;
}

function createBossIntroScreen(boss) {
  const section = createElement("div", "boss-intro-card");
  section.setAttribute("aria-labelledby", "boss-intro-title");
  section.append(createElement("p", "eyebrow", "Final encounter"));
  const title = createElement("h1", "boss-intro-title", boss.name);
  title.id = "boss-intro-title";
  section.append(title);
  section.append(
    createElement("p", "boss-intro-subtitle", "The grainworks guardian stands in your path"),
  );
  return section;
}

function createBossRewardScreen(level, summary, onContinue) {
  const section = createElement("div", "screen-card boss-reward-card");
  section.setAttribute("aria-labelledby", "boss-reward-title");

  const copy = createElement("div", "screen-copy");
  copy.append(
    createElement("p", "eyebrow", `Level ${level.id} complete · Campaign finale`),
  );
  const title = createElement("h1", "screen-title", `${summary.bossName} defeated`);
  title.id = "boss-reward-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      `${level.name} is complete. The final guardian has fallen.`,
    ),
  );
  copy.append(
    createElement(
      "p",
      "boss-reward-amount",
      summary.awarded
        ? `Reward earned: +${summary.rewardPoints} points`
        : `Reward already claimed: ${summary.rewardPoints} points`,
    ),
  );
  copy.append(
    createElement(
      "p",
      "boss-reward-total",
      `Saved boss rewards: ${summary.totalRewardPoints} points`,
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(createButton("Continue", "button--primary", onContinue));
  section.append(copy, action);
  return section;
}

function createGameOverScreen(onReturnToTitle, onRestartAtCheckpoint, hasCheckpoint) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", "Shift ended"));

  const title = createElement("h1", "screen-title", "Game over");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      hasCheckpoint
        ? "The player has lost all health. Restart at the saved checkpoint or return to the title."
        : "The player has lost all health. Return to the title to begin a new run.",
    ),
  );

  const action = createElement("div", "screen-action");
  if (hasCheckpoint) {
    action.append(
      createButton("Restart at checkpoint", "button--primary", onRestartAtCheckpoint),
    );
  }
  action.append(
    createButton("Return to title", "button--secondary", onReturnToTitle),
  );

  section.append(copy, action);
  return section;
}

function createLevelCompleteScreen(level, onNextLevel, onRestartLevel, onReturnToTitle) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", `Level ${level.id} complete`));
  copy.append(createElement("h1", "screen-title", level.name));
  copy.append(
    createElement(
      "p",
      "screen-description",
      "The destination is reached. Continue to the next level or replay this level.",
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(createButton("Next level", "button--primary", onNextLevel));
  action.append(createButton("Restart level", "button--secondary", onRestartLevel));
  action.append(createButton("Return to title", "button--secondary", onReturnToTitle));
  section.append(copy, action);
  return section;
}

function createVictoryScreen(onRestartLevel, onReturnToTitle) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", "Campaign complete"));
  copy.append(createElement("h1", "screen-title", "All 10 levels conquered"));
  copy.append(
    createElement(
      "p",
      "screen-description",
      "The final destination is reached. Replay the ultimate challenge or return to the title.",
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(createButton("Restart level", "button--primary", onRestartLevel));
  action.append(createButton("Return to title", "button--secondary", onReturnToTitle));
  section.append(copy, action);
  return section;
}

export function createScreens(container, {
  onStart,
  onContinue,
  onOpenLevelSelect,
  onOpenAudioSettings,
  onOpenAbout,
  onSelectLevel,
  onReturnToTitle,
  onReturnFromAudioSettings,
  getAudioSettingsReturnLabel,
  onResume,
  onRestartFromPause,
  onNextLevel,
  onRestartLevel,
  onBossRewardContinue,
  onRestartAtCheckpoint,
  onResetProgress,
  onSetAudioPreferences,
  getAudioPreferences,
  getCurrentLevel,
  getBoss,
  getBossRewardSummary,
  getProgress,
  hasSavedProgress,
  hasCheckpoint,
}) {
  return {
    render(state) {
      let screen;
      container.classList.toggle(
        "screen-ui--overlay",
        state === GAME_STATES.BOSS_INTRO,
      );
      container.classList.toggle("screen-ui--paused", state === GAME_STATES.PAUSED);
      if (state === GAME_STATES.BOSS_INTRO) {
        const boss = getBoss();
        if (!boss) {
          throw new Error("Boss introduction requires an active boss.");
        }
        screen = createBossIntroScreen(boss);
      } else if (state === GAME_STATES.BOSS_REWARD) {
        const summary = getBossRewardSummary();
        if (!summary) {
          throw new Error("Boss reward screen requires a completed boss reward.");
        }
        screen = createBossRewardScreen(
          getCurrentLevel(),
          summary,
          onBossRewardContinue,
        );
      } else if (state === GAME_STATES.PAUSED) {
        screen = createPauseScreen({
          onResume,
          onRestartLevel: onRestartFromPause,
          onOpenAudioSettings,
          onReturnToTitle,
        });
      } else if (state === GAME_STATES.PLAYING) {
        screen = createPlaceholderScreen(onReturnToTitle, getCurrentLevel());
      } else if (state === GAME_STATES.GAME_OVER) {
        screen = createGameOverScreen(
          onReturnToTitle,
          onRestartAtCheckpoint,
          hasCheckpoint(),
        );
      } else if (state === GAME_STATES.LEVEL_COMPLETE) {
        screen = createLevelCompleteScreen(
          getCurrentLevel(),
          onNextLevel,
          onRestartLevel,
          onReturnToTitle,
        );
      } else if (state === GAME_STATES.VICTORY) {
        screen = createVictoryScreen(onRestartLevel, onReturnToTitle);
      } else if (state === GAME_STATES.LEVEL_SELECT) {
        screen = createLevelSelectScreen({
          progress: getProgress(),
          onSelectLevel,
          onReturnToTitle,
        });
      } else if (state === GAME_STATES.AUDIO_SETTINGS) {
        screen = createAudioSettingsScreen({
          preferences: getAudioPreferences(),
          onSetAudioPreferences,
          onReturn: onReturnFromAudioSettings,
          returnLabel: getAudioSettingsReturnLabel(),
        });
      } else if (state === GAME_STATES.ABOUT) {
        screen = createAboutScreen(onReturnToTitle);
      } else {
        screen = createTitleScreen({
          onStart,
          onContinue,
          onOpenLevelSelect,
          onOpenAudioSettings,
          onOpenAbout,
          onResetProgress,
          hasSavedProgress,
          progress: getProgress(),
        });
      }

      container.replaceChildren(screen);
    },
  };
}

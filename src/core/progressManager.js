const STORAGE_KEY = "silo-heliostat.progress.v1";

function createDefaultProgress() {
  return {
    version: 1,
    highestUnlockedLevel: 1,
    completedLevelIds: [],
    campaignCompleted: false,
    bestScores: {},
  };
}

function isValidProgress(value) {
  if (!value || typeof value !== "object") {
    return false;
  }

  if (
    value.version !== 1 ||
    !Number.isInteger(value.highestUnlockedLevel) ||
    value.highestUnlockedLevel < 1 ||
    value.highestUnlockedLevel > 10 ||
    !Array.isArray(value.completedLevelIds)
  ) {
    return false;
  }

  if (
    !value.completedLevelIds.every(
      (id) => Number.isInteger(id) && id >= 1 && id <= 10,
    ) ||
    typeof value.campaignCompleted !== "boolean" ||
    !value.bestScores ||
    typeof value.bestScores !== "object"
  ) {
    return false;
  }

  return true;
}

export function createProgressManager(storage = window.localStorage) {
  let progress = createDefaultProgress();

  function load() {
    try {
      const saved = storage.getItem(STORAGE_KEY);
      if (!saved) {
        return progress;
      }

      const parsed = JSON.parse(saved);
      progress = isValidProgress(parsed)
        ? {
            ...createDefaultProgress(),
            ...parsed,
            completedLevelIds: [...new Set(parsed.completedLevelIds)],
            bestScores: { ...parsed.bestScores },
          }
        : createDefaultProgress();
    } catch {
      progress = createDefaultProgress();
    }
    return progress;
  }

  function save() {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Storage may be unavailable in private or restricted browser contexts.
    }
  }

  function reset() {
    progress = createDefaultProgress();
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Storage may be unavailable in private or restricted browser contexts.
    }
  }

  load();

  return {
    get state() {
      return {
        ...progress,
        completedLevelIds: [...progress.completedLevelIds],
        bestScores: { ...progress.bestScores },
      };
    },

    hasSavedProgress() {
      return (
        progress.highestUnlockedLevel > 1 ||
        progress.completedLevelIds.length > 0 ||
        progress.campaignCompleted
      );
    },

    isLevelUnlocked(levelId) {
      return levelId <= progress.highestUnlockedLevel;
    },

    isLevelCompleted(levelId) {
      return progress.completedLevelIds.includes(levelId);
    },

    completeLevel(levelId, score) {
      if (!Number.isInteger(levelId) || levelId < 1 || levelId > 10) {
        return;
      }

      if (!progress.completedLevelIds.includes(levelId)) {
        progress.completedLevelIds.push(levelId);
      }

      progress.highestUnlockedLevel = Math.max(
        progress.highestUnlockedLevel,
        Math.min(10, levelId + 1),
      );

      const previousBest = Number(progress.bestScores[levelId]) || 0;
      if (Number.isFinite(score) && score > previousBest) {
        progress.bestScores[levelId] = score;
      }

      if (levelId === 10) {
        progress.campaignCompleted = true;
        progress.highestUnlockedLevel = 10;
      }

      save();
    },

    reset,
  };
}

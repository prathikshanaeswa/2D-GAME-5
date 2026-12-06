const STORAGE_KEY = "silo-heliostat.progress.v1";
const CURRENT_VERSION = 2;

function createDefaultProgress() {
  return {
    version: CURRENT_VERSION,
    highestUnlockedLevel: 1,
    completedLevelIds: [],
    campaignCompleted: false,
    bestScores: {},
    earnedRewards: {},
  };
}

function normalizeProgress(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  if (
    (value.version !== 1 && value.version !== CURRENT_VERSION) ||
    !Number.isInteger(value.highestUnlockedLevel) ||
    value.highestUnlockedLevel < 1 ||
    value.highestUnlockedLevel > 10 ||
    !Array.isArray(value.completedLevelIds)
  ) {
    return null;
  }

  if (
    !value.completedLevelIds.every(
      (id) => Number.isInteger(id) && id >= 1 && id <= 10,
    ) ||
    typeof value.campaignCompleted !== "boolean" ||
    !value.bestScores ||
    typeof value.bestScores !== "object" ||
    Array.isArray(value.bestScores)
  ) {
    return null;
  }

  const bestScores = {};
  for (const [levelId, score] of Object.entries(value.bestScores)) {
    if (
      !/^(?:[1-9]|10)$/.test(levelId) ||
      !Number.isFinite(score) ||
      score < 0
    ) {
      return null;
    }
    bestScores[levelId] = score;
  }

  const earnedRewards = value.version === 1 ? {} : value.earnedRewards;
  if (
    !earnedRewards ||
    typeof earnedRewards !== "object" ||
    Array.isArray(earnedRewards)
  ) {
    return null;
  }

  for (const [rewardId, points] of Object.entries(earnedRewards)) {
    if (
      !/^[a-z0-9][a-z0-9-]*$/.test(rewardId) ||
      !Number.isSafeInteger(points) ||
      points < 0
    ) {
      return null;
    }
  }

  const totalRewardPoints = Object.values(earnedRewards).reduce(
    (total, points) => total + points,
    0,
  );
  if (!Number.isSafeInteger(totalRewardPoints)) {
    return null;
  }

  return {
    version: CURRENT_VERSION,
    highestUnlockedLevel: value.highestUnlockedLevel,
    completedLevelIds: [...new Set(value.completedLevelIds)],
    campaignCompleted: value.campaignCompleted,
    bestScores,
    earnedRewards: { ...earnedRewards },
  };
}

export function createProgressManager(storage) {
  if (storage === undefined) {
    try {
      storage = window.localStorage;
    } catch (error) {
      console.warn("Progress storage is unavailable.", error);
    }
  }

  let progress = createDefaultProgress();

  function load() {
    let saved;
    try {
      saved = storage?.getItem(STORAGE_KEY);
    } catch (error) {
      console.warn("Saved progress could not be read.", error);
      return progress;
    }

    if (!saved) {
      return progress;
    }

    let parsed;
    try {
      parsed = JSON.parse(saved);
    } catch (error) {
      console.warn("Saved progress is not valid JSON.", error);
      return progress;
    }

    const normalized = normalizeProgress(parsed);
    if (!normalized) {
      console.warn("Saved progress has an unsupported or invalid format.");
      return progress;
    }

    progress = normalized;
    if (parsed.version !== CURRENT_VERSION) {
      save();
    }
    return progress;
  }

  function save() {
    if (!storage) {
      return false;
    }

    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(progress));
      return true;
    } catch (error) {
      console.warn("Progress could not be saved because storage is unavailable.", error);
      return false;
    }
  }

  function reset() {
    progress = createDefaultProgress();
    if (!storage) {
      return;
    }

    try {
      storage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.warn("Saved progress could not be removed.", error);
    }
  }

  load();

  return {
    get state() {
      return {
        ...progress,
        completedLevelIds: [...progress.completedLevelIds],
        bestScores: { ...progress.bestScores },
        earnedRewards: { ...progress.earnedRewards },
        totalRewardPoints: Object.values(progress.earnedRewards).reduce(
          (total, points) => total + points,
          0,
        ),
      };
    },

    hasSavedProgress() {
      return (
        progress.highestUnlockedLevel > 1 ||
        progress.completedLevelIds.length > 0 ||
        progress.campaignCompleted ||
        Object.keys(progress.earnedRewards).length > 0
      );
    },

    isLevelUnlocked(levelId) {
      return (
        Number.isInteger(levelId) &&
        levelId >= 1 &&
        levelId <= progress.highestUnlockedLevel
      );
    },

    isLevelCompleted(levelId) {
      return progress.completedLevelIds.includes(levelId);
    },

    completeLevel(levelId, score) {
      if (
        !Number.isInteger(levelId) ||
        levelId < 1 ||
        levelId > 10 ||
        levelId > progress.highestUnlockedLevel
      ) {
        return false;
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
      return true;
    },

    claimReward(rewardId, points) {
      if (
        typeof rewardId !== "string" ||
        !/^[a-z0-9][a-z0-9-]*$/.test(rewardId) ||
        !Number.isSafeInteger(points) ||
        points <= 0 ||
        !Number.isSafeInteger(
          Object.values(progress.earnedRewards).reduce(
            (total, earnedPoints) => total + earnedPoints,
            0,
          ) + points,
        ) ||
        Object.prototype.hasOwnProperty.call(progress.earnedRewards, rewardId)
      ) {
        return false;
      }

      progress.earnedRewards[rewardId] = points;
      save();
      return true;
    },

    reset,
  };
}

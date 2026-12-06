const STORAGE_KEY = "silo-heliostat.progress.v1";
const INVALID_BACKUP_KEY = `${STORAGE_KEY}.invalid-backup`;
const CURRENT_VERSION = 3;

function createDefaultProgress() {
  return {
    version: CURRENT_VERSION,
    highestUnlockedLevel: 1,
    completedLevelIds: [],
    campaignCompleted: false,
    bestScores: {},
    earnedRewards: {},
    campaignScore: 0,
    campaignCoins: 0,
    campaignGems: 0,
  };
}

function isNonNegativeSafeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function normalizeProgress(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![1, 2, CURRENT_VERSION].includes(value.version) ||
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

  const completedLevelIds = [...new Set(value.completedLevelIds)];
  const completedLevels = new Set(completedLevelIds);
  if (
    completedLevelIds.some(
      (id) => id >= value.highestUnlockedLevel && id !== 10,
    ) ||
    Array.from(
      { length: value.highestUnlockedLevel - 1 },
      (_, index) => index + 1,
    ).some((id) => !completedLevels.has(id)) ||
    value.campaignCompleted !== completedLevels.has(10) ||
    (value.campaignCompleted && value.highestUnlockedLevel !== 10)
  ) {
    return null;
  }

  const bestScores = {};
  for (const [levelId, score] of Object.entries(value.bestScores)) {
    if (
      !/^(?:[1-9]|10)$/.test(levelId) ||
      !completedLevels.has(Number(levelId)) ||
      !isNonNegativeSafeInteger(score)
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
      !isNonNegativeSafeInteger(points)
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

  const campaignScore = value.version === CURRENT_VERSION
    ? value.campaignScore
    : 0;
  const campaignCoins = value.version === CURRENT_VERSION
    ? value.campaignCoins
    : 0;
  const campaignGems = value.version === CURRENT_VERSION
    ? value.campaignGems
    : 0;
  if (
    !isNonNegativeSafeInteger(campaignScore) ||
    !isNonNegativeSafeInteger(campaignCoins) ||
    !isNonNegativeSafeInteger(campaignGems)
  ) {
    return null;
  }

  return {
    version: CURRENT_VERSION,
    highestUnlockedLevel: value.highestUnlockedLevel,
    completedLevelIds,
    campaignCompleted: value.campaignCompleted,
    bestScores,
    earnedRewards: { ...earnedRewards },
    campaignScore,
    campaignCoins,
    campaignGems,
  };
}

export function createProgressManager(storage, { onNotice = () => {} } = {}) {
  let progress = createDefaultProgress();
  let storageWritesBlocked = false;

  function notify(type, message) {
    onNotice({ type, message });
  }

  if (storage === undefined) {
    try {
      storage = window.localStorage;
    } catch (error) {
      storage = null;
      storageWritesBlocked = true;
      console.warn("Progress storage is unavailable.", error);
      notify(
        "warning",
        "Saved progress could not be accessed. Progress may not persist.",
      );
    }
  }

  function preserveRejectedSave(rawSave) {
    if (!storage) {
      storageWritesBlocked = true;
      notify(
        "warning",
        "Saved progress could not be loaded. Fresh progress is in use, but storage is unavailable.",
      );
      return;
    }

    try {
      const backup = storage.getItem(INVALID_BACKUP_KEY);
      if (backup === null) {
        storage.setItem(INVALID_BACKUP_KEY, rawSave);
        if (storage.getItem(INVALID_BACKUP_KEY) !== rawSave) {
          throw new Error("The saved-progress backup could not be verified.");
        }
      } else if (backup !== rawSave) {
        storageWritesBlocked = true;
        notify(
          "warning",
          "Saved progress could not be loaded. Existing data was preserved and will not be overwritten.",
        );
        return;
      }

      notify(
        "warning",
        "Saved progress could not be loaded. A backup was preserved; a fresh campaign is in use.",
      );
    } catch (error) {
      storageWritesBlocked = true;
      console.warn(
        "Invalid saved progress could not be backed up; the original save will be preserved.",
        error,
      );
      notify(
        "warning",
        "Saved progress could not be loaded. The original data was preserved and will not be overwritten.",
      );
    }
  }

  function save(reason = "progress") {
    if (!storage || storageWritesBlocked) {
      notify(
        "warning",
        "Progress could not be saved. Existing saved data was preserved.",
      );
      return false;
    }

    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(progress));
      if (reason !== "migration") {
        notify("success", "Progress Saved");
      }
      return true;
    } catch (error) {
      console.warn("Progress could not be saved because storage is unavailable.", error);
      notify("warning", "Progress could not be saved.");
      return false;
    }
  }

  function load() {
    let saved;
    try {
      saved = storage?.getItem(STORAGE_KEY);
    } catch (error) {
      storageWritesBlocked = true;
      console.warn("Saved progress could not be read.", error);
      notify(
        "warning",
        "Saved progress could not be read. Fresh progress is in use.",
      );
      return;
    }

    if (saved === null || saved === undefined) {
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(saved);
    } catch (error) {
      console.warn("Saved progress is not valid JSON.", error);
      preserveRejectedSave(saved);
      return;
    }

    const normalized = normalizeProgress(parsed);
    if (!normalized) {
      console.warn("Saved progress has an unsupported or invalid format.");
      preserveRejectedSave(saved);
      return;
    }

    progress = normalized;
    if (parsed.version !== CURRENT_VERSION) {
      save("migration");
    }
  }

  function reset() {
    progress = createDefaultProgress();
    if (!storage) {
      return;
    }

    try {
      storage.removeItem(STORAGE_KEY);
      storage.removeItem(INVALID_BACKUP_KEY);
      storageWritesBlocked = false;
    } catch (error) {
      console.warn("Saved progress could not be removed.", error);
      notify("warning", "Saved progress could not be reset.");
    }
  }

  load();

  return {
    get state() {
      return {
        ...progress,
        highestCompletedLevel: progress.completedLevelIds.reduce(
          (highest, levelId) => Math.max(highest, levelId),
          0,
        ),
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
        progress.campaignScore > 0 ||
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

    completeLevel(levelId, score, campaignSnapshot = null) {
      if (
        !Number.isInteger(levelId) ||
        levelId < 1 ||
        levelId > 10 ||
        levelId > progress.highestUnlockedLevel ||
        !isNonNegativeSafeInteger(score) ||
        (campaignSnapshot !== null &&
          (!campaignSnapshot ||
            typeof campaignSnapshot !== "object" ||
            Array.isArray(campaignSnapshot) ||
            !isNonNegativeSafeInteger(campaignSnapshot.score) ||
            !isNonNegativeSafeInteger(campaignSnapshot.coins) ||
            !isNonNegativeSafeInteger(campaignSnapshot.gems)))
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

      const previousBest = progress.bestScores[levelId] ?? 0;
      progress.bestScores[levelId] = Math.max(previousBest, score);

      if (campaignSnapshot) {
        progress.campaignScore = campaignSnapshot.score;
        progress.campaignCoins = campaignSnapshot.coins;
        progress.campaignGems = campaignSnapshot.gems;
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

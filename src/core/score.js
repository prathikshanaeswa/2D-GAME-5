import { COLLECTIBLE_SCORES } from "../config.js";

export function createScoreManager() {
  let score = 0;
  let coins = 0;
  let gems = 0;

  return {
    get state() {
      return { score, coins, gems };
    },

    reset() {
      score = 0;
      coins = 0;
      gems = 0;
    },

    restore(snapshot) {
      score = snapshot.score;
      coins = snapshot.coins;
      gems = snapshot.gems;
    },

    collect(type, multiplier = 1) {
      if (!Number.isFinite(multiplier) || multiplier < 1) {
        throw new RangeError("Score multipliers must be finite values of at least one.");
      }

      const points = Math.round((COLLECTIBLE_SCORES[type] || 0) * multiplier);
      if (!Number.isSafeInteger(points)) {
        throw new RangeError("Collected points must be a safe integer.");
      }

      if (type === "coin") {
        coins += 1;
      } else if (type === "gem" || type === "bonus") {
        gems += 1;
      }

      score += points;
      return points;
    },

    addPoints(points) {
      if (!Number.isSafeInteger(points) || points <= 0) {
        throw new RangeError("Score rewards must be positive safe integers.");
      }
      score += points;
    },
  };
}

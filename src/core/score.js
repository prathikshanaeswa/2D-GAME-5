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

    collect(type) {
      if (type === "coin") {
        coins += 1;
      } else if (type === "gem" || type === "bonus") {
        gems += 1;
      }

      score += COLLECTIBLE_SCORES[type] || 0;
    },
  };
}

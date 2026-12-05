import { LEVELS } from "./levelData.js";

export function createLevelManager() {
  let currentIndex = 0;

  return {
    get currentIndex() {
      return currentIndex;
    },
    get currentLevel() {
      return LEVELS[currentIndex];
    },
    get count() {
      return LEVELS.length;
    },
    get isFinalLevel() {
      return currentIndex === LEVELS.length - 1;
    },
    loadLevel(index) {
      if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) {
        throw new RangeError("Level index is outside the 10-level campaign.");
      }
      currentIndex = index;
      return LEVELS[currentIndex];
    },
    resetCurrentLevel() {
      return LEVELS[currentIndex];
    },
    nextLevel() {
      if (currentIndex >= LEVELS.length - 1) {
        return null;
      }
      currentIndex += 1;
      return LEVELS[currentIndex];
    },
    returnToTitle() {
      currentIndex = 0;
    },
  };
}

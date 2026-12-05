import { LOGICAL_WIDTH, WORLD_WIDTH } from "../config.js";

export function createCamera() {
  let x = 0;
  let targetX = 0;

  function clamp(value) {
    return Math.max(0, Math.min(WORLD_WIDTH - LOGICAL_WIDTH, value));
  }

  return {
    get x() {
      return x;
    },

    reset() {
      x = 0;
      targetX = 0;
    },

    follow(player, deltaSeconds) {
      targetX = clamp(
        player.x + player.width / 2 - LOGICAL_WIDTH * 0.5,
      );
      const smoothing = 1 - Math.exp(-5.5 * deltaSeconds);
      x = clamp(x + (targetX - x) * smoothing);
    },
  };
}

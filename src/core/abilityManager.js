import { POWER_UP_CONFIG } from "../entities/powerUpConfig.js";

const SHIELD_ID = "shield";
const SCORE_MULTIPLIER_ID = "score-multiplier";

export function createAbilityManager(player) {
  const activeEffects = new Map();
  let shieldBlockTime = 0;

  function getPowerUp(id) {
    if (!Object.prototype.hasOwnProperty.call(POWER_UP_CONFIG, id)) {
      throw new RangeError(`Unknown power-up: ${id}`);
    }
    return POWER_UP_CONFIG[id];
  }

  function syncMovementModifiers() {
    player.setAbilityModifiers({
      speedMultiplier: activeEffects.has("speed-boost")
        ? POWER_UP_CONFIG["speed-boost"].multiplier
        : 1,
      jumpMultiplier: activeEffects.has("jump-boost")
        ? POWER_UP_CONFIG["jump-boost"].multiplier
        : 1,
    });
  }

  function canCollect(id) {
    const powerUp = getPowerUp(id);
    if (id === "health-restore") {
      return player.state.health < player.state.maxHealth;
    }
    return Number.isFinite(powerUp.duration) && powerUp.duration > 0;
  }

  function activate(id) {
    const powerUp = getPowerUp(id);
    if (!canCollect(id)) {
      return null;
    }

    if (id === "health-restore") {
      const restored = player.restoreHealth(powerUp.amount);
      if (restored === 0) {
        return null;
      }
      return {
        id,
        name: powerUp.name,
        active: false,
        restored,
        message: `${powerUp.name} +${restored} HP`,
      };
    }

    const refreshed = activeEffects.has(id);
    activeEffects.set(id, {
      remaining: powerUp.duration,
    });
    syncMovementModifiers();
    return {
      id,
      name: powerUp.name,
      active: true,
      duration: powerUp.duration,
      remaining: powerUp.duration,
      refreshed,
      message: refreshed ? `${powerUp.name} refreshed` : `${powerUp.name} active`,
    };
  }

  function update(deltaSeconds) {
    const delta = Number.isFinite(deltaSeconds)
      ? Math.min(Math.max(deltaSeconds, 0), 1 / 20)
      : 0;
    let movementChanged = false;
    for (const [id, effect] of activeEffects) {
      effect.remaining = Math.max(0, effect.remaining - delta);
      if (effect.remaining === 0) {
        activeEffects.delete(id);
        movementChanged = true;
      }
    }
    shieldBlockTime = Math.max(0, shieldBlockTime - delta);
    if (movementChanged) {
      syncMovementModifiers();
    }
  }

  function blockDamage() {
    if (
      player.state.invulnerabilityTime > 0 ||
      !activeEffects.has(SHIELD_ID)
    ) {
      return false;
    }
    shieldBlockTime = 0.45;
    return true;
  }

  function clear() {
    activeEffects.clear();
    shieldBlockTime = 0;
    syncMovementModifiers();
  }

  return {
    activate,
    canCollect,
    update,
    blockDamage,
    clear,
    getScoreMultiplier() {
      return activeEffects.has(SCORE_MULTIPLIER_ID)
        ? POWER_UP_CONFIG[SCORE_MULTIPLIER_ID].multiplier
        : 1;
    },
    get state() {
      return {
        active: [...activeEffects].map(([id, effect]) => ({
          id,
          name: POWER_UP_CONFIG[id].name,
          remaining: effect.remaining,
          duration: POWER_UP_CONFIG[id].duration,
          multiplier: POWER_UP_CONFIG[id].multiplier ?? null,
        })),
        shieldActive: activeEffects.has(SHIELD_ID),
        shieldBlockTime,
        scoreMultiplier: activeEffects.has(SCORE_MULTIPLIER_ID)
          ? POWER_UP_CONFIG[SCORE_MULTIPLIER_ID].multiplier
          : 1,
      };
    },
  };
}

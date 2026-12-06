import { LOGICAL_HEIGHT } from "../config.js";
import { getSolidSurfaces } from "../environment/world.js";
import { POWER_UP_CONFIG } from "./powerUpConfig.js";
import { isRectVisibleInCamera, isVisibleInCamera } from "../rendering/visibility.js";

const PICKUP_SIZE = 28;
const COLLECTION_EFFECT_DURATION = 0.62;
const NOTIFICATION_DURATION = 2.2;

function overlaps(first, second) {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

function hazardBounds(hazard) {
  if (hazard.type === "moving") {
    return {
      x: hazard.minX,
      y: hazard.y,
      width: hazard.maxX - hazard.minX + hazard.width,
      height: hazard.height,
    };
  }
  if (hazard.type === "falling") {
    return {
      x: hazard.x,
      y: hazard.y,
      width: hazard.width,
      height: hazard.restY - hazard.y + hazard.height,
    };
  }
  return hazard;
}

function enemyBounds(enemy) {
  const isFlyer = enemy.type === "flyer";
  const baseY = Number.isFinite(enemy.baseY) ? enemy.baseY : enemy.y;
  const leftBoundary = Number.isFinite(enemy.leftBoundary)
    ? enemy.leftBoundary
    : enemy.x;
  const rightBoundary = Number.isFinite(enemy.rightBoundary)
    ? enemy.rightBoundary
    : enemy.x + enemy.width;
  const top = isFlyer ? Math.max(0, baseY - 72) : enemy.y;
  const bottom = isFlyer
    ? Math.min(LOGICAL_HEIGHT, baseY + 72 + enemy.height)
    : enemy.y + enemy.height;
  return {
    x: leftBoundary,
    y: top,
    width: rightBoundary - leftBoundary,
    height: bottom - top,
  };
}

function validateLevel(level) {
  if (
    !level ||
    !Number.isFinite(level.worldWidth) ||
    level.worldWidth <= 0 ||
    !Array.isArray(level.platforms)
  ) {
    throw new TypeError("Power-up levels need a positive world width and platform list.");
  }

  const definitions = level.powerUps ?? [];
  if (!Array.isArray(definitions)) {
    throw new TypeError("Power-up levels need a power-up list.");
  }

  const ids = new Set();
  const pickups = definitions.map((definition) => {
    if (
      typeof definition.id !== "string" ||
      !/^[a-z0-9][a-z0-9-]*$/.test(definition.id) ||
      ids.has(definition.id)
    ) {
      throw new TypeError("Power-ups need unique, valid IDs within their level.");
    }
    ids.add(definition.id);

    if (!Object.prototype.hasOwnProperty.call(POWER_UP_CONFIG, definition.type)) {
      throw new TypeError(`Power-up ${definition.id} has an unsupported type.`);
    }

    const pickup = {
      ...definition,
      width: definition.width ?? PICKUP_SIZE,
      height: definition.height ?? PICKUP_SIZE,
    };
    if (
      !Number.isFinite(pickup.x) ||
      !Number.isFinite(pickup.y) ||
      !Number.isFinite(pickup.width) ||
      !Number.isFinite(pickup.height) ||
      pickup.width <= 0 ||
      pickup.height <= 0 ||
      pickup.x < 0 ||
      pickup.y < 0 ||
      pickup.x + pickup.width > level.worldWidth ||
      pickup.y + pickup.height > LOGICAL_HEIGHT
    ) {
      throw new RangeError(`Power-up ${pickup.id} is outside the playable world.`);
    }

    const intersectsPlatform = getSolidSurfaces(level.platforms).some((surface) =>
      overlaps(pickup, surface),
    );
    if (intersectsPlatform) {
      throw new Error(`Power-up ${pickup.id} starts inside a solid surface.`);
    }

    for (const hazard of level.hazards ?? []) {
      if (overlaps(pickup, hazardBounds(hazard))) {
        throw new Error(`Power-up ${pickup.id} overlaps hazard ${hazard.id}.`);
      }
    }

    for (const enemy of level.enemies ?? []) {
      if (overlaps(pickup, enemyBounds(enemy))) {
        throw new Error(`Power-up ${pickup.id} overlaps enemy ${enemy.id}'s patrol.`);
      }
    }

    return pickup;
  });

  return pickups;
}

export function createPowerUpSystem(abilityManager, onCollect = () => {}) {
  let definitions = [];
  let pickups = [];
  const effects = [];
  let notification = null;

  function reset() {
    pickups = definitions.map((pickup) => ({
      ...pickup,
      collected: false,
    }));
    effects.length = 0;
    notification = null;
  }

  function configureLevel(level) {
    definitions = validateLevel(level);
    reset();
  }

  function update(deltaSeconds, player) {
    const delta = Number.isFinite(deltaSeconds)
      ? Math.min(Math.max(deltaSeconds, 0), 1 / 20)
      : 0;

    if (notification) {
      notification.remaining = Math.max(0, notification.remaining - delta);
      if (notification.remaining === 0) {
        notification = null;
      }
    }

    for (let index = effects.length - 1; index >= 0; index -= 1) {
      effects[index].age += delta;
      if (effects[index].age >= COLLECTION_EFFECT_DURATION) {
        effects.splice(index, 1);
      }
    }

    for (const pickup of pickups) {
      if (
        pickup.collected ||
        !abilityManager.canCollect(pickup.type) ||
        !overlaps(player, pickup)
      ) {
        continue;
      }

      const activation = abilityManager.activate(pickup.type);
      if (!activation) {
        continue;
      }

      pickup.collected = true;
      const config = POWER_UP_CONFIG[pickup.type];
      effects.push({
        x: pickup.x + pickup.width / 2,
        y: pickup.y + pickup.height / 2,
        age: 0,
        color: config.color,
        icon: config.icon,
      });
      notification = {
        id: activation.id,
        name: activation.name,
        message: activation.message,
        color: config.color,
        remaining: NOTIFICATION_DURATION,
      };
      onCollect(activation, { ...pickup });
    }
  }

  function draw(context, elapsedSeconds, cameraX = 0) {
    for (const pickup of pickups) {
      if (
        pickup.collected ||
        !isVisibleInCamera(pickup, cameraX)
      ) {
        continue;
      }

      const config = POWER_UP_CONFIG[pickup.type];
      const centerX = pickup.x + pickup.width / 2;
      const centerY =
        pickup.y +
        pickup.height / 2 +
        Math.sin(elapsedSeconds * 3 + pickup.x * 0.025) * 3;
      const size = 10 + Math.sin(elapsedSeconds * 4 + pickup.x) * 1.2;

      context.save();
      context.globalAlpha = 0.55 + Math.sin(elapsedSeconds * 4 + pickup.x) * 0.16;
      context.fillStyle = config.color;
      context.beginPath();
      context.arc(centerX, centerY, 15, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.translate(centerX, centerY);
      context.rotate(Math.PI / 4);
      context.fillStyle = "#25251f";
      context.fillRect(-size, -size, size * 2, size * 2);
      context.strokeStyle = config.color;
      context.lineWidth = 2;
      context.strokeRect(-size, -size, size * 2, size * 2);
      context.rotate(-Math.PI / 4);
      context.fillStyle = "#f4ead1";
      context.font = "700 10px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(config.icon, 0, 0);
      context.restore();
    }

    for (const effect of effects) {
      if (!isRectVisibleInCamera(effect.x - 24, effect.y - 36, 48, 72, cameraX)) {
        continue;
      }
      const progress = effect.age / COLLECTION_EFFECT_DURATION;
      context.save();
      context.globalAlpha = 1 - progress;
      context.strokeStyle = effect.color;
      context.lineWidth = 3 - progress * 2;
      context.beginPath();
      context.arc(effect.x, effect.y, 8 + progress * 26, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = effect.color;
      context.font = "700 13px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText(effect.icon, effect.x, effect.y - progress * 28);
      context.restore();
    }
  }

  return {
    configureLevel,
    update,
    draw,
    reset,
    get state() {
      return {
        pickups: pickups.map(({ id, type, x, y, collected }) => ({
          id,
          type,
          x,
          y,
          collected,
        })),
        notification: notification ? { ...notification } : null,
      };
    },
  };
}

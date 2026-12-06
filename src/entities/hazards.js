import { LOGICAL_HEIGHT, PLAYER_CONFIG } from "../config.js";
import { getSolidSurfaces } from "../environment/world.js";
import { isVisibleInCamera } from "../rendering/visibility.js";

const HAZARD_TYPES = new Set([
  "static",
  "moving",
  "falling",
  "floor",
  "timed",
]);
const SPAWN_CLEARANCE = 200;

function overlaps(first, second) {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

function horizontalGap(first, second) {
  if (first.x + first.width < second.x) {
    return second.x - (first.x + first.width);
  }
  if (second.x + second.width < first.x) {
    return first.x - (second.x + second.width);
  }
  return 0;
}

function snapshot(hazard) {
  return {
    id: hazard.id,
    type: hazard.type,
    x: hazard.x,
    y: hazard.y,
    width: hazard.width,
    height: hazard.height,
    active: hazard.active,
    phase: hazard.phase,
    phaseTime: hazard.phaseTime,
    direction: hazard.direction,
  };
}

function isPositive(value) {
  return Number.isFinite(value) && value > 0;
}

function validateCycle(
  hazard,
  { requireActiveDuration = true, requireInitialDelay = true } = {},
) {
  const durations = requireActiveDuration
    ? ["warningDuration", "activeDuration", "cooldownDuration"]
    : ["warningDuration", "cooldownDuration"];
  for (const field of durations) {
    if (!isPositive(hazard[field])) {
      throw new TypeError(`Hazard ${hazard.id} needs a positive ${field}.`);
    }
  }
  if (
    requireInitialDelay &&
    (!Number.isFinite(hazard.initialDelay) || hazard.initialDelay < 0)
  ) {
    throw new TypeError(`Hazard ${hazard.id} needs a non-negative initialDelay.`);
  }
}

function validateLevel(level) {
  if (
    !level ||
    !Number.isFinite(level.worldWidth) ||
    level.worldWidth <= 0 ||
    !level.spawn ||
    !Number.isFinite(level.spawn.x) ||
    !Array.isArray(level.platforms)
  ) {
    throw new TypeError("Hazard levels need a world width, spawn, and platform list.");
  }

  const definitions = level.hazards ?? [];
  if (!Array.isArray(definitions)) {
    throw new TypeError("Hazard levels need a hazard list.");
  }

  const ids = new Set();
  for (const hazard of definitions) {
    if (
      typeof hazard.id !== "string" ||
      !/^[a-z0-9][a-z0-9-]*$/.test(hazard.id) ||
      ids.has(hazard.id)
    ) {
      throw new TypeError("Hazards need unique, valid IDs within their level.");
    }
    ids.add(hazard.id);

    if (
      !HAZARD_TYPES.has(hazard.type) ||
      !Number.isFinite(hazard.x) ||
      !Number.isFinite(hazard.y) ||
      !isPositive(hazard.width) ||
      !isPositive(hazard.height)
    ) {
      throw new TypeError(`Hazard ${hazard.id} has an invalid type or bounds.`);
    }

    if (
      hazard.x < 0 ||
      hazard.y < 0 ||
      hazard.x + hazard.width > level.worldWidth ||
      hazard.y + hazard.height > LOGICAL_HEIGHT
    ) {
      throw new RangeError(`Hazard ${hazard.id} is outside the playable world.`);
    }

    const spawn = {
      x: level.spawn.x,
      width: PLAYER_CONFIG.width,
    };
    if (horizontalGap(hazard, spawn) < SPAWN_CLEARANCE) {
      throw new RangeError(`Hazard ${hazard.id} is too close to the player spawn.`);
    }

    if (hazard.type === "moving") {
      if (
        !Number.isFinite(hazard.minX) ||
        !Number.isFinite(hazard.maxX) ||
        !isPositive(hazard.speed) ||
        hazard.minX < 0 ||
        hazard.maxX < hazard.minX ||
        hazard.x < hazard.minX ||
        hazard.x > hazard.maxX ||
        hazard.maxX + hazard.width > level.worldWidth
      ) {
        throw new RangeError(`Moving hazard ${hazard.id} has invalid patrol bounds.`);
      }
    }

    if (hazard.type === "floor" || hazard.type === "timed") {
      validateCycle(hazard);
    }

    if (hazard.type === "falling") {
      validateCycle(hazard, {
        requireActiveDuration: false,
        requireInitialDelay: false,
      });
      if (
        !isPositive(hazard.restY - hazard.y) ||
        hazard.restY + hazard.height > LOGICAL_HEIGHT ||
        !isPositive(hazard.gravity) ||
        !isPositive(hazard.maxFallSpeed) ||
        !Number.isFinite(hazard.triggerRange) ||
        hazard.triggerRange < 0 ||
        !isPositive(hazard.impactDuration)
      ) {
        throw new RangeError(`Falling hazard ${hazard.id} has invalid drop settings.`);
      }
    }
  }

  return definitions;
}

function createHazard(definition) {
  const isAlwaysActive =
    definition.type === "static" || definition.type === "moving";
  return {
    ...definition,
    startX: definition.x,
    startY: definition.y,
    active: isAlwaysActive,
    phase: isAlwaysActive
      ? "active"
      : definition.type === "falling"
        ? "armed"
        : "idle",
    phaseTime: definition.initialDelay ?? 0,
    animationTime: 0,
    direction: 1,
    velocityY: 0,
    contactLatched: false,
  };
}

export function createHazardSystem({
  onWarning = () => {},
  onActivate = () => {},
} = {}) {
  let definitions = [];
  let hazards = [];
  let solidSurfaces = getSolidSurfaces();

  function reset() {
    hazards = definitions.map(createHazard);
  }

  function configureLevel(level) {
    definitions = validateLevel(level);
    solidSurfaces = getSolidSurfaces(level.platforms);
    reset();
  }

  function beginWarning(hazard) {
    hazard.phase = "warning";
    hazard.phaseTime = hazard.warningDuration;
    hazard.active = false;
    onWarning(snapshot(hazard));
  }

  function beginTimedActivation(hazard) {
    hazard.phase = "active";
    hazard.phaseTime = hazard.activeDuration;
    hazard.active = true;
    onActivate(snapshot(hazard));
  }

  function updateCycle(hazard, delta) {
    hazard.phaseTime = Math.max(0, hazard.phaseTime - delta);
    if (hazard.phase === "idle" && hazard.phaseTime === 0) {
      beginWarning(hazard);
    } else if (hazard.phase === "warning" && hazard.phaseTime === 0) {
      beginTimedActivation(hazard);
    } else if (hazard.phase === "active" && hazard.phaseTime === 0) {
      hazard.phase = "idle";
      hazard.phaseTime = hazard.cooldownDuration;
      hazard.active = false;
    }
  }

  function playerIsUnder(hazard, player) {
    const playerBounds = {
      x: player.x,
      width: player.width,
    };
    return (
      horizontalGap(hazard, playerBounds) <= hazard.triggerRange &&
      player.y + player.height > hazard.startY + hazard.height
    );
  }

  function getLandingY(hazard, nextY) {
    let landingY = hazard.restY;
    for (const surface of solidSurfaces) {
      const crossesSurface =
        hazard.x < surface.x + surface.width &&
        hazard.x + hazard.width > surface.x &&
        surface.y >= hazard.y + hazard.height &&
        surface.y <= nextY + hazard.height;
      if (crossesSurface) {
        landingY = Math.min(landingY, surface.y - hazard.height);
      }
    }
    return landingY;
  }

  function updateFalling(hazard, delta, player) {
    if (hazard.phase === "armed") {
      if (player && playerIsUnder(hazard, player)) {
        beginWarning(hazard);
      }
      return;
    }

    if (hazard.phase === "warning") {
      hazard.phaseTime = Math.max(0, hazard.phaseTime - delta);
      if (hazard.phaseTime === 0) {
        hazard.phase = "falling";
        hazard.active = true;
        hazard.velocityY = 0;
        onActivate(snapshot(hazard));
      }
      return;
    }

    if (hazard.phase === "falling") {
      hazard.velocityY = Math.min(
        hazard.maxFallSpeed,
        hazard.velocityY + hazard.gravity * delta,
      );
      const nextY = hazard.y + hazard.velocityY * delta;
      const landingY = getLandingY(hazard, nextY);
      if (nextY >= landingY) {
        hazard.y = landingY;
        hazard.phase = "impact";
        hazard.phaseTime = hazard.impactDuration;
      } else {
        hazard.y = nextY;
      }
      return;
    }

    hazard.phaseTime = Math.max(0, hazard.phaseTime - delta);
    if (hazard.phase === "impact" && hazard.phaseTime === 0) {
      hazard.phase = "cooldown";
      hazard.phaseTime = hazard.cooldownDuration;
      hazard.active = false;
    } else if (hazard.phase === "cooldown" && hazard.phaseTime === 0) {
      hazard.y = hazard.startY;
      hazard.velocityY = 0;
      hazard.phase = "armed";
    }
  }

  function update(deltaSeconds, player = null) {
    const delta = Math.min(Math.max(deltaSeconds, 0), 1 / 20);
    for (const hazard of hazards) {
      hazard.animationTime += delta;
      if (hazard.type === "moving") {
        hazard.x += hazard.direction * hazard.speed * delta;
        if (hazard.x <= hazard.minX) {
          hazard.x = hazard.minX;
          hazard.direction = 1;
        } else if (hazard.x >= hazard.maxX) {
          hazard.x = hazard.maxX;
          hazard.direction = -1;
        }
      } else if (hazard.type === "floor" || hazard.type === "timed") {
        updateCycle(hazard, delta);
      } else if (hazard.type === "falling") {
        updateFalling(hazard, delta, player);
      }
    }
  }

  function checkPlayerCollision(player) {
    const contacts = [];
    for (const hazard of hazards) {
      if (!hazard.active || !overlaps(player, hazard)) {
        hazard.contactLatched = false;
        continue;
      }
      if (!hazard.contactLatched) {
        hazard.contactLatched = true;
        contacts.push(snapshot(hazard));
      }
    }
    return contacts;
  }

  function drawSpikes(context, hazard, color) {
    const teeth = Math.max(2, Math.floor(hazard.width / 16));
    const toothWidth = hazard.width / teeth;
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(hazard.x, hazard.y + hazard.height);
    for (let index = 0; index < teeth; index += 1) {
      const left = hazard.x + index * toothWidth;
      context.lineTo(left + toothWidth / 2, hazard.y);
      context.lineTo(left + toothWidth, hazard.y + hazard.height);
    }
    context.closePath();
    context.fill();
    context.fillRect(
      hazard.x,
      hazard.y + hazard.height - 5,
      hazard.width,
      5,
    );
  }

  function drawWarning(context, hazard) {
    if (hazard.phase !== "warning") {
      return;
    }
    context.save();
    context.globalAlpha = 0.6 + Math.sin(hazard.animationTime * 18) * 0.3;
    context.fillStyle = "#ffd27b";
    context.font = "700 18px Segoe UI, sans-serif";
    context.textAlign = "center";
    context.fillText(
      `${Math.max(1, Math.ceil(hazard.phaseTime))} !`,
      hazard.x + hazard.width / 2,
      hazard.y - 8,
    );
    context.restore();
  }

  function draw(context, cameraX = 0) {
    for (const hazard of hazards) {
      if (!isVisibleInCamera(hazard, cameraX)) {
        continue;
      }
      context.save();
      if (hazard.type === "static") {
        drawSpikes(context, hazard, "#b87551");
      } else if (hazard.type === "moving") {
        context.fillStyle = "#6d5940";
        context.fillRect(hazard.x, hazard.y + 5, hazard.width, hazard.height - 5);
        context.fillStyle = "#e0ad5b";
        context.fillRect(hazard.x + 4, hazard.y + 9, hazard.width - 8, 5);
        context.fillStyle = "#302b22";
        context.fillRect(hazard.x + 8, hazard.y + 19, hazard.width - 16, 5);
        context.strokeStyle = "#d4bc8b";
        context.lineWidth = 2;
        context.strokeRect(
          hazard.x + 1,
          hazard.y + 3,
          hazard.width - 2,
          hazard.height - 4,
        );
      } else if (hazard.type === "falling") {
        const anchorX = hazard.x + hazard.width / 2;
        context.strokeStyle = "#766b58";
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(anchorX, 0);
        context.lineTo(anchorX, hazard.y);
        context.stroke();
        context.fillStyle = hazard.active ? "#a35c43" : "#78654b";
        context.fillRect(hazard.x, hazard.y, hazard.width, hazard.height);
        context.fillStyle = "#ddbc7c";
        context.fillRect(
          hazard.x + 5,
          hazard.y + 5,
          hazard.width - 10,
          5,
        );
        if (hazard.phase === "impact") {
          context.strokeStyle = "#ffd27b";
          context.lineWidth = 3;
          context.beginPath();
          context.ellipse(
            anchorX,
            hazard.y + hazard.height,
            20 + (hazard.impactDuration - hazard.phaseTime) * 45,
            5,
            0,
            0,
            Math.PI * 2,
          );
          context.stroke();
        }
      } else if (hazard.type === "floor") {
        const color = hazard.active
          ? "#bd5545"
          : hazard.phase === "warning"
            ? "#d09a4c"
            : "#68573e";
        drawSpikes(context, hazard, color);
      } else {
        context.fillStyle = "#454a40";
        context.fillRect(
          hazard.x,
          hazard.y + hazard.height - 9,
          hazard.width,
          9,
        );
        context.fillStyle = hazard.active
          ? "#dd7651"
          : hazard.phase === "warning"
            ? "#e1b45e"
            : "#77705b";
        const plumeHeight = hazard.active
          ? hazard.height - 12
          : hazard.phase === "warning"
            ? 9 + Math.sin(hazard.animationTime * 16) * 5
            : 4;
        context.fillRect(
          hazard.x + hazard.width * 0.3,
          hazard.y + hazard.height - 9 - plumeHeight,
          hazard.width * 0.4,
          plumeHeight,
        );
      }
      drawWarning(context, hazard);
      context.restore();
    }
  }

  return {
    configureLevel,
    update,
    checkPlayerCollision,
    draw,
    reset,
    get state() {
      return hazards.map(snapshot);
    },
  };
}

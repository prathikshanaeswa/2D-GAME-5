import { LOGICAL_HEIGHT } from "../config.js";
import { isVisibleInCamera } from "../rendering/visibility.js";

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const MAX_DELTA = 1 / 20;

function isPosition(position) {
  return (
    position &&
    Number.isFinite(position.x) &&
    Number.isFinite(position.y)
  );
}

function validatePlatform(definition, worldWidth, ids) {
  if (
    !definition ||
    typeof definition.id !== "string" ||
    !ID_PATTERN.test(definition.id) ||
    ids.has(definition.id) ||
    !["platform", "elevator"].includes(definition.type) ||
    !Number.isFinite(definition.width) ||
    definition.width <= 0 ||
    !Number.isFinite(definition.height) ||
    definition.height <= 0 ||
    !Number.isFinite(definition.speed) ||
    definition.speed <= 0
  ) {
    throw new TypeError("Moving platforms need unique IDs, valid dimensions, type, and speed.");
  }

  ids.add(definition.id);

  function validatePoint(point) {
    if (
      !isPosition(point) ||
      point.x < 0 ||
      point.x + definition.width > worldWidth ||
      point.y < 0 ||
      point.y + definition.height > LOGICAL_HEIGHT
    ) {
      throw new RangeError(`Moving platform "${definition.id}" has an out-of-world position.`);
    }
    return { x: point.x, y: point.y };
  }

  if (definition.type === "platform") {
    const from = validatePoint(definition.from);
    const to = validatePoint(definition.to);
    const movesHorizontally = from.y === to.y && from.x !== to.x;
    const movesVertically = from.x === to.x && from.y !== to.y;
    if (!movesHorizontally && !movesVertically) {
      throw new TypeError(
        `Moving platform "${definition.id}" must travel on one axis between distinct endpoints.`,
      );
    }

    return {
      ...definition,
      from,
      to,
      x: from.x,
      y: from.y,
      previousX: from.x,
      previousY: from.y,
      direction: 1,
      moving: true,
    };
  }

  if (!Array.isArray(definition.stops) || definition.stops.length < 2) {
    throw new TypeError(`Elevator "${definition.id}" needs at least two stops.`);
  }

  const stops = definition.stops.map(validatePoint);
  if (
    stops.some((stop) => stop.x !== stops[0].x) ||
    new Set(stops.map((stop) => stop.y)).size !== stops.length
  ) {
    throw new TypeError(
      `Elevator "${definition.id}" stops must share a horizontal position and have distinct heights.`,
    );
  }

  const initialStop = definition.initialStop ?? 0;
  if (!Number.isInteger(initialStop) || initialStop < 0 || initialStop >= stops.length) {
    throw new RangeError(`Elevator "${definition.id}" has an invalid initial stop.`);
  }

  return {
    ...definition,
    stops,
    currentStop: initialStop,
    targetStop: null,
    x: stops[initialStop].x,
    y: stops[initialStop].y,
    previousX: stops[initialStop].x,
    previousY: stops[initialStop].y,
    moving: false,
  };
}

function moveToward(platform, target, distance) {
  const dx = target.x - platform.x;
  const dy = target.y - platform.y;
  const remaining = Math.hypot(dx, dy);
  if (remaining <= distance) {
    platform.x = target.x;
    platform.y = target.y;
    return remaining;
  }

  const fraction = distance / remaining;
  platform.x += dx * fraction;
  platform.y += dy * fraction;
  return distance;
}

export function createMovingPlatformSystem() {
  let definitions = [];
  let platforms = [];

  function reset() {
    platforms = definitions.map((definition) => {
      if (definition.type === "platform") {
        return {
          ...definition,
          x: definition.from.x,
          y: definition.from.y,
          previousX: definition.from.x,
          previousY: definition.from.y,
          direction: 1,
          moving: true,
        };
      }

      const stop = definition.stops[definition.initialStop ?? 0];
      return {
        ...definition,
        currentStop: definition.initialStop ?? 0,
        targetStop: null,
        x: stop.x,
        y: stop.y,
        previousX: stop.x,
        previousY: stop.y,
        moving: false,
      };
    });
  }

  function configureLevel(level) {
    if (!level || !Number.isFinite(level.worldWidth) || level.worldWidth <= 0) {
      throw new TypeError("Moving platforms require a level with a positive world width.");
    }

    const ids = new Set();
    definitions = (level.movingPlatforms ?? []).map((definition) =>
      validatePlatform(definition, level.worldWidth, ids)
    );
    reset();
  }

  function updatePlatform(platform, delta) {
    platform.previousX = platform.x;
    platform.previousY = platform.y;
    let remaining = platform.speed * delta;

    if (platform.type === "platform") {
      while (remaining > 0) {
        const target = platform.direction > 0 ? platform.to : platform.from;
        const distance = moveToward(platform, target, remaining);
        remaining = Math.max(0, remaining - distance);
        if (platform.x === target.x && platform.y === target.y) {
          platform.direction *= -1;
        } else {
          break;
        }
      }
      return;
    }

    if (!platform.moving || platform.targetStop === null) {
      return;
    }

    const target = platform.stops[platform.targetStop];
    moveToward(platform, target, remaining);
    if (platform.x === target.x && platform.y === target.y) {
      platform.currentStop = platform.targetStop;
      platform.targetStop = null;
      platform.moving = false;
    }
  }

  function update(deltaSeconds) {
    const delta = Number.isFinite(deltaSeconds)
      ? Math.min(Math.max(deltaSeconds, 0), MAX_DELTA)
      : 0;
    for (const platform of platforms) {
      updatePlatform(platform, delta);
    }
  }

  function activateElevator(id) {
    const elevator = platforms.find(
      (platform) => platform.id === id && platform.type === "elevator",
    );
    if (!elevator || elevator.moving) {
      return false;
    }

    elevator.targetStop = (elevator.currentStop + 1) % elevator.stops.length;
    elevator.moving = true;
    return true;
  }

  function draw(context, cameraX = 0) {
    for (const platform of platforms) {
      if (!isVisibleInCamera(platform, cameraX)) {
        continue;
      }
      context.save();
      context.fillStyle = platform.type === "elevator" ? "#777f72" : "#786b53";
      context.fillRect(platform.x, platform.y + 4, platform.width, platform.height - 4);
      context.fillStyle = platform.type === "elevator" ? "#b9c3aa" : "#c2a66f";
      context.fillRect(platform.x, platform.y, platform.width, 5);
      context.fillStyle = "#363b34";
      context.fillRect(platform.x + 5, platform.y + platform.height - 5, platform.width - 10, 3);
      context.strokeStyle = "rgb(24 29 25 / 70%)";
      context.lineWidth = 1;
      context.strokeRect(platform.x + 0.5, platform.y + 0.5, platform.width - 1, platform.height - 1);
      context.restore();
    }
  }

  return {
    configureLevel,
    reset,
    update,
    activateElevator,
    draw,
    get surfaces() {
      return platforms.map((platform) => ({
        id: platform.id,
        x: platform.x,
        y: platform.y,
        width: platform.width,
        height: platform.height,
        previousX: platform.previousX,
        previousY: platform.previousY,
        deltaX: platform.x - platform.previousX,
        deltaY: platform.y - platform.previousY,
        carry: true,
        moving: platform.type === "platform" || platform.moving,
      }));
    },
    get elevatorStates() {
      return platforms
        .filter((platform) => platform.type === "elevator")
        .map((platform) => ({
          id: platform.id,
          name: platform.name ?? "Elevator",
          x: platform.x,
          y: platform.y,
          width: platform.width,
          height: platform.height,
          moving: platform.moving,
        }));
    },
    get ids() {
      return platforms.map((platform) => platform.id);
    },
  };
}

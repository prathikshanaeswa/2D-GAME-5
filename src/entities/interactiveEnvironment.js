import { LOGICAL_HEIGHT, PLAYER_CONFIG } from "../config.js";
import { isVisibleInCamera } from "../rendering/visibility.js";

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const INTERACTION_RADIUS = 74;

function validateBounds(object, worldWidth, label) {
  if (
    !object ||
    typeof object.id !== "string" ||
    !ID_PATTERN.test(object.id) ||
    !Number.isFinite(object.x) ||
    !Number.isFinite(object.y) ||
    !Number.isFinite(object.width) ||
    object.width <= 0 ||
    !Number.isFinite(object.height) ||
    object.height <= 0 ||
    object.x < 0 ||
    object.y < 0 ||
    object.x + object.width > worldWidth ||
    object.y + object.height > LOGICAL_HEIGHT
  ) {
    throw new TypeError(`${label} needs a valid ID and in-world bounds.`);
  }
}

function overlaps(first, second) {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

function distanceToBounds(point, bounds) {
  const dx = Math.max(bounds.x - point.x, 0, point.x - (bounds.x + bounds.width));
  const dy = Math.max(bounds.y - point.y, 0, point.y - (bounds.y + bounds.height));
  return Math.hypot(dx, dy);
}

export function createInteractiveEnvironment(movingPlatforms, {
  onSwitchChange = () => {},
  onDoorChange = () => {},
  onElevatorActivate = () => {},
  onCheckpoint = () => {},
} = {}) {
  let switches = [];
  let doors = [];
  let checkpoints = [];
  let activeCheckpointId = null;
  const interactionCenter = { x: 0, y: 0 };

  function reset({ checkpointId = null } = {}) {
    switches = switches.map((item) => ({ ...item, active: false }));
    activeCheckpointId =
      checkpointId && checkpoints.some((checkpoint) => checkpoint.id === checkpointId)
        ? checkpointId
        : null;
  }

  function configureLevel(nextLevel, { checkpointId = null } = {}) {
    if (!nextLevel || !Number.isFinite(nextLevel.worldWidth) || nextLevel.worldWidth <= 0) {
      throw new TypeError("Interactive objects require a level with a positive world width.");
    }

    const configured = nextLevel.interactiveObjects ?? {};
    if (typeof configured !== "object" || Array.isArray(configured)) {
      throw new TypeError("Interactive object configuration must be an object.");
    }
    const nextSwitches = configured.switches ?? [];
    const nextDoors = configured.doors ?? [];
    const nextCheckpoints = configured.checkpoints ?? [];
    if (
      !Array.isArray(nextSwitches) ||
      !Array.isArray(nextDoors) ||
      !Array.isArray(nextCheckpoints)
    ) {
      throw new TypeError("Interactive object collections must be arrays.");
    }

    const ids = new Set(movingPlatforms.ids);
    for (const [items, label] of [
      [nextSwitches, "Switch"],
      [nextDoors, "Door"],
      [nextCheckpoints, "Checkpoint"],
    ]) {
      for (const item of items) {
        validateBounds(item, nextLevel.worldWidth, label);
        if (ids.has(item.id)) {
          throw new TypeError(`Interactive object ID "${item.id}" is not unique in this level.`);
        }
        ids.add(item.id);
      }
    }

    const switchIds = new Set(nextSwitches.map((item) => item.id));
    for (const door of nextDoors) {
      if (
        !Array.isArray(door.requiredSwitches) ||
        door.requiredSwitches.length === 0 ||
        !door.requiredSwitches.every((id) => switchIds.has(id))
      ) {
        throw new TypeError(`Door "${door.id}" must require one or more configured switches.`);
      }
    }

    for (const checkpoint of nextCheckpoints) {
      if (
        !checkpoint.respawn ||
        !Number.isFinite(checkpoint.respawn.x) ||
        !Number.isFinite(checkpoint.respawn.y) ||
        checkpoint.respawn.x < 0 ||
        checkpoint.respawn.x + PLAYER_CONFIG.width > nextLevel.worldWidth ||
        checkpoint.respawn.y < 0 ||
        checkpoint.respawn.y + PLAYER_CONFIG.height > LOGICAL_HEIGHT
      ) {
        throw new RangeError(`Checkpoint "${checkpoint.id}" needs a valid player respawn position.`);
      }
    }

    switches = nextSwitches.map((item) => ({
      ...item,
      name: item.name ?? "Switch",
      active: false,
    }));
    doors = nextDoors.map((item) => ({ ...item, name: item.name ?? "Door" }));
    checkpoints = nextCheckpoints.map((item) => ({
      ...item,
      name: item.name ?? "Checkpoint",
      respawn: { ...item.respawn },
    }));
    reset({ checkpointId });
  }

  function getSwitch(id) {
    return switches.find((item) => item.id === id);
  }

  function isDoorOpen(door) {
    return door.requiredSwitches.every((id) => getSwitch(id)?.active);
  }

  function getNearbyObject(player) {
    interactionCenter.x = player.x + player.width / 2;
    interactionCenter.y = player.y + player.height / 2;
    let nearestObject = null;
    let nearestKind = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const item of switches) {
      const distance = distanceToBounds(interactionCenter, item);
      if (distance <= INTERACTION_RADIUS && distance < nearestDistance) {
        nearestObject = item;
        nearestKind = "switch";
        nearestDistance = distance;
      }
    }

    for (const item of movingPlatforms.elevatorStates) {
      const distance = distanceToBounds(interactionCenter, item);
      if (distance <= INTERACTION_RADIUS && distance < nearestDistance) {
        nearestObject = item;
        nearestKind = "elevator";
        nearestDistance = distance;
      }
    }

    for (const item of doors) {
      const distance = distanceToBounds(interactionCenter, item);
      if (distance <= INTERACTION_RADIUS && distance < nearestDistance) {
        nearestObject = item;
        nearestKind = "door";
        nearestDistance = distance;
      }
    }

    if (!nearestObject) {
      return null;
    }
    const result = { ...nearestObject, kind: nearestKind };
    if (nearestKind === "door") {
      result.open = isDoorOpen(nearestObject);
    }
    return result;
  }

  function getPrompt(player) {
    const nearby = getNearbyObject(player);
    if (!nearby) {
      return null;
    }

    if (nearby.kind === "switch") {
      return `E · ${nearby.active ? "Deactivate" : "Activate"} ${nearby.name}`;
    }
    if (nearby.kind === "elevator") {
      return nearby.moving ? `${nearby.name} is moving` : `E · Call ${nearby.name}`;
    }
    if (nearby.open) {
      return `${nearby.name} is open`;
    }
    const requiredNames = nearby.requiredSwitches
      .map((id) => getSwitch(id)?.name)
      .filter(Boolean)
      .join(", ");
    return `${nearby.name} locked · Activate ${requiredNames}`;
  }

  function interact(player) {
    const nearby = getNearbyObject(player);
    if (!nearby) {
      return false;
    }

    if (nearby.kind === "switch") {
      const before = doors.map((door) => isDoorOpen(door));
      const configuredSwitch = getSwitch(nearby.id);
      configuredSwitch.active = !configuredSwitch.active;
      onSwitchChange({ ...configuredSwitch });
      doors.forEach((door, index) => {
        const open = isDoorOpen(door);
        if (open !== before[index]) {
          onDoorChange({ ...door, open });
        }
      });
      return true;
    }

    if (nearby.kind === "elevator") {
      const activated = movingPlatforms.activateElevator(nearby.id);
      if (activated) {
        onElevatorActivate({ ...nearby });
      }
      return activated;
    }
    return false;
  }

  function activateCheckpoint(checkpoint) {
    if (activeCheckpointId === checkpoint.id) {
      return;
    }
    activeCheckpointId = checkpoint.id;
    onCheckpoint({
      id: checkpoint.id,
      name: checkpoint.name,
      x: checkpoint.respawn.x,
      y: checkpoint.respawn.y,
    });
  }

  function update(player) {
    if (!player) {
      return;
    }
    for (const checkpoint of checkpoints) {
      if (overlaps(player, checkpoint)) {
        activateCheckpoint(checkpoint);
        break;
      }
    }
  }

  function draw(context, elapsedSeconds, cameraX = 0) {
    for (const door of doors) {
      if (!isVisibleInCamera(door, cameraX)) {
        continue;
      }
      const open = isDoorOpen(door);
      context.save();
      context.fillStyle = "#353a32";
      context.fillRect(door.x, door.y, 5, door.height);
      context.fillRect(door.x + door.width - 5, door.y, 5, door.height);
      context.fillStyle = open ? "rgb(190 205 151 / 20%)" : "#6e5640";
      context.fillRect(door.x + 5, door.y, door.width - 10, door.height);
      context.fillStyle = open ? "#9db684" : "#c49b58";
      context.fillRect(door.x + 5, door.y, door.width - 10, 5);
      if (!open) {
        context.fillStyle = "#3e3426";
        context.fillRect(door.x + door.width / 2 - 2, door.y + 8, 4, door.height - 16);
        context.fillStyle = "#e8c77d";
        context.beginPath();
        context.arc(door.x + door.width - 10, door.y + door.height / 2, 2, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }

    for (const item of switches) {
      if (!isVisibleInCamera(item, cameraX)) {
        continue;
      }
      context.save();
      context.fillStyle = "#353a32";
      context.fillRect(item.x + item.width / 2 - 5, item.y + 12, 10, item.height - 12);
      context.fillStyle = item.active ? "#9db684" : "#6f5842";
      context.fillRect(item.x, item.y + 8, item.width, 9);
      context.fillStyle = item.active ? "#d9e8af" : "#c49b58";
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + 8, 5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = item.active ? "#d9e8af" : "#d2ae6b";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(item.x + item.width / 2, item.y + 10);
      context.lineTo(item.x + item.width / 2 + (item.active ? 6 : -6), item.y + 2);
      context.stroke();
      context.restore();
    }

    for (const checkpoint of checkpoints) {
      if (!isVisibleInCamera(checkpoint, cameraX)) {
        continue;
      }
      const active = checkpoint.id === activeCheckpointId;
      const centerX = checkpoint.x + checkpoint.width / 2;
      const centerY = checkpoint.y + checkpoint.height / 2;
      context.save();
      context.globalAlpha = active ? 0.85 : 0.48 + Math.sin(elapsedSeconds * 3) * 0.12;
      context.strokeStyle = active ? "#b9e6a3" : "#90b7a0";
      context.lineWidth = active ? 3 : 2;
      context.beginPath();
      context.ellipse(centerX, centerY, checkpoint.width / 2, checkpoint.height / 2, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = active ? "#b9e6a3" : "#90b7a0";
      context.fillRect(centerX - 2, checkpoint.y + 5, 4, checkpoint.height - 10);
      context.restore();
    }
  }

  return {
    configureLevel,
    reset,
    update,
    interact,
    getPrompt,
    draw,
    get solidSurfaces() {
      return doors
        .filter((door) => !isDoorOpen(door))
        .map((door) => ({
          id: door.id,
          x: door.x,
          y: door.y,
          width: door.width,
          height: door.height,
          previousX: door.x,
          previousY: door.y,
          carry: false,
          moving: false,
        }));
    },
    get state() {
      const checkpoint = checkpoints.find(
        (item) => item.id === activeCheckpointId,
      );
      return {
        switches: switches.map((item) => ({ ...item })),
        doors: doors.map((item) => ({
          ...item,
          open: isDoorOpen(item),
          requiredSwitches: [...item.requiredSwitches],
        })),
        checkpoint: checkpoint
          ? {
              id: checkpoint.id,
              name: checkpoint.name,
              x: checkpoint.respawn.x,
              y: checkpoint.respawn.y,
            }
          : null,
      };
    },
  };
}

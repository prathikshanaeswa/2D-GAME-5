import { LOGICAL_HEIGHT, PLAYER_CONFIG } from "../config.js";
import { getSolidSurfaces } from "../environment/world.js";

function overlapOnX(player, surface) {
  return (
    player.x + player.width > surface.x &&
    player.x < surface.x + surface.width
  );
}

export function createPlayer({
  onJump = () => {},
  onDamage = () => {},
  onAttack = () => {},
} = {}) {
  let spawn = Object.freeze({
    x: 75,
    y: 472 - PLAYER_CONFIG.height,
  });
  let checkpoint = { ...spawn };
  let worldWidth = 1920;
  let solidSurfaces = getSolidSurfaces();
  let groundedPlatformId = null;
  let controlsEnabled = true;
  let abilityModifiers = {
    speedMultiplier: 1,
    jumpMultiplier: 1,
  };
  const keys = new Set();
  const jumpKeys = new Set([" ", "Spacebar"]);

  const player = {
    x: spawn.x,
    y: spawn.y,
    previousX: spawn.x,
    previousY: spawn.y,
    width: PLAYER_CONFIG.width,
    height: PLAYER_CONFIG.height,
    velocityX: 0,
    velocityY: 0,
    facing: 1,
    grounded: true,
    animationTime: 0,
    health: 3,
    maxHealth: 3,
    invulnerabilityTime: 0,
    damageFlashTime: 0,
    attackTime: 0,
    attackCooldown: 0,
    attackId: 0,
  };

  function resetAt(position) {
    controlsEnabled = true;
    abilityModifiers = {
      speedMultiplier: 1,
      jumpMultiplier: 1,
    };
    player.x = position.x;
    player.y = position.y;
    player.previousX = position.x;
    player.previousY = position.y;
    player.velocityX = 0;
    player.velocityY = 0;
    player.facing = 1;
    player.grounded = true;
    player.animationTime = 0;
    player.health = player.maxHealth;
    player.invulnerabilityTime = 0;
    player.damageFlashTime = 0;
    player.attackTime = 0;
    player.attackCooldown = 0;
    player.attackId = 0;
    groundedPlatformId = null;
    keys.clear();
  }

  function reset() {
    checkpoint = { ...spawn };
    resetAt(spawn);
  }

  function configureLevel(level) {
    spawn = Object.freeze({
      x: level.spawn.x,
      y: level.spawn.y,
    });
    checkpoint = { ...spawn };
    worldWidth = level.worldWidth;
    solidSurfaces = getSolidSurfaces(level.platforms);
    reset();
  }

  function setCheckpoint(position) {
    if (
      !position ||
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y) ||
      position.x < 0 ||
      position.x + player.width > worldWidth ||
      position.y < 0 ||
      position.y + player.height > LOGICAL_HEIGHT
    ) {
      throw new RangeError("Player checkpoint must be inside the current level.");
    }
    checkpoint = { x: position.x, y: position.y };
  }

  function respawnAtCheckpoint() {
    resetAt(checkpoint);
  }

  function takeDamage(sourceX) {
    if (player.invulnerabilityTime > 0) {
      return false;
    }

    player.health = Math.max(0, player.health - 1);
    player.invulnerabilityTime = 1.25;
    player.damageFlashTime = 0.45;

    const knockbackDirection =
      player.x + player.width / 2 < sourceX ? -1 : 1;
    player.velocityX = knockbackDirection * 260;
    player.velocityY = -220;
    onDamage();

    return true;
  }

  function restoreHealth(amount) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new RangeError("Health restoration must be a positive integer.");
    }

    const previousHealth = player.health;
    player.health = Math.min(player.maxHealth, player.health + amount);
    return player.health - previousHealth;
  }

  function setAbilityModifiers({ speedMultiplier = 1, jumpMultiplier = 1 }) {
    if (
      !Number.isFinite(speedMultiplier) ||
      speedMultiplier <= 0 ||
      !Number.isFinite(jumpMultiplier) ||
      jumpMultiplier <= 0
    ) {
      throw new RangeError("Player ability modifiers must be positive finite values.");
    }
    abilityModifiers = { speedMultiplier, jumpMultiplier };
  }

  function setKey(code, pressed) {
    if (pressed) {
      keys.add(code);
    } else {
      keys.delete(code);
    }
  }

  function onKeyDown(event) {
    const controls = [
      "KeyA",
      "KeyD",
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "KeyJ",
      "KeyX",
    ];
    if (controls.includes(event.code) || jumpKeys.has(event.key)) {
      event.preventDefault();
    }

    if (!controlsEnabled) {
      return;
    }

    if (
      (event.code === "KeyJ" || event.code === "KeyX") &&
      !event.repeat &&
      player.attackCooldown === 0
    ) {
      player.attackTime = 0.22;
      player.attackCooldown = 0.38;
      player.attackId += 1;
      onAttack();
    }

    if (
      (event.code === "Space" || jumpKeys.has(event.key)) &&
      !event.repeat &&
      player.grounded
    ) {
      player.velocityY = -PLAYER_CONFIG.jumpSpeed * abilityModifiers.jumpMultiplier;
      player.grounded = false;
      groundedPlatformId = null;
      onJump();
    }

    setKey(event.code, true);
  }

  function onKeyUp(event) {
    setKey(event.code, false);
  }

  function clearKeys() {
    keys.clear();
  }

  function moveToward(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta) {
      return target;
    }
    return current + Math.sign(target - current) * maxDelta;
  }

  function update(deltaSeconds, additionalSurfaces = []) {
    if (!Array.isArray(additionalSurfaces)) {
      throw new TypeError("Additional player collision surfaces must be an array.");
    }
    const delta = Number.isFinite(deltaSeconds)
      ? Math.min(Math.max(deltaSeconds, 0), 1 / 20)
      : 0;
    if (!controlsEnabled) {
      player.animationTime += delta;
      return;
    }

    const surfaces = [...solidSurfaces, ...additionalSurfaces];
    const support = groundedPlatformId
      ? additionalSurfaces.find(
          (surface) => surface.id === groundedPlatformId && surface.carry,
        )
      : null;
    player.previousX = player.x;
    player.previousY = player.y;
    if (support) {
      player.x += support.deltaX ?? 0;
      player.y += support.deltaY ?? 0;
    } else {
      groundedPlatformId = null;
    }

    player.invulnerabilityTime = Math.max(
      0,
      player.invulnerabilityTime - delta,
    );
    player.damageFlashTime = Math.max(
      0,
      player.damageFlashTime - delta,
    );
    player.attackTime = Math.max(0, player.attackTime - delta);
    player.attackCooldown = Math.max(0, player.attackCooldown - delta);
    const left = keys.has("KeyA") || keys.has("ArrowLeft");
    const right = keys.has("KeyD") || keys.has("ArrowRight");
    const direction = Number(right) - Number(left);

    if (direction !== 0) {
      player.velocityX = moveToward(
        player.velocityX,
        direction * PLAYER_CONFIG.maxRunSpeed * abilityModifiers.speedMultiplier,
        PLAYER_CONFIG.acceleration * delta,
      );
      player.facing = direction;
    } else {
      player.velocityX = moveToward(
        player.velocityX,
        0,
        PLAYER_CONFIG.deceleration * delta,
      );
    }

    player.velocityY += PLAYER_CONFIG.gravity * delta;

    player.x += player.velocityX * delta;
    player.x = Math.max(0, Math.min(worldWidth - player.width, player.x));

    const horizontalDelta = player.x - player.previousX;
    for (const surface of surfaces) {
      const previousSurfaceX = surface.previousX ?? surface.x;
      const surfaceDeltaX = surface.x - previousSurfaceX;
      const relativeHorizontalDelta = horizontalDelta - surfaceDeltaX;
      const overlapsVertically =
        player.y + player.height > surface.y &&
        player.y < surface.y + surface.height;

      if (
        relativeHorizontalDelta > 0 &&
        player.previousX + player.width <= previousSurfaceX &&
        player.x + player.width > surface.x &&
        overlapsVertically
      ) {
        player.x = surface.x - player.width;
        player.velocityX = 0;
      } else if (
        relativeHorizontalDelta < 0 &&
        player.previousX >= previousSurfaceX + surface.width &&
        player.x < surface.x + surface.width &&
        overlapsVertically
      ) {
        player.x = surface.x + surface.width;
        player.velocityX = 0;
      }
    }

    player.y += player.velocityY * delta;
    player.grounded = false;
    groundedPlatformId = null;

    for (const surface of surfaces) {
      if (!overlapOnX(player, surface)) {
        continue;
      }

      const previousSurfaceY = surface.previousY ?? surface.y;
      const surfaceDeltaY = surface.y - previousSurfaceY;
      const previousBottom = player.previousY + player.height;
      const nextBottom = player.y + player.height;
      const relativeVerticalDelta =
        player.y - player.previousY - surfaceDeltaY;
      if (
        relativeVerticalDelta >= 0 &&
        previousBottom <= previousSurfaceY &&
        nextBottom >= surface.y
      ) {
        player.y = surface.y - player.height;
        player.velocityY = 0;
        player.grounded = true;
        groundedPlatformId = surface.carry ? surface.id : null;
      } else if (
        surfaceDeltaY < 0 &&
        previousBottom <= previousSurfaceY &&
        nextBottom >= surface.y
      ) {
        player.y = surface.y - player.height;
        player.velocityY = 0;
        player.grounded = true;
        groundedPlatformId = surface.carry ? surface.id : null;
      } else if (
        relativeVerticalDelta < 0 &&
        player.previousY >= previousSurfaceY + surface.height &&
        player.y <= surface.y + surface.height
      ) {
        player.y = surface.y + surface.height;
        player.velocityY = 0;
      }
    }

    if (player.y + player.height > LOGICAL_HEIGHT) {
      player.y = LOGICAL_HEIGHT - player.height;
      player.velocityY = 0;
      player.grounded = true;
    }

    player.animationTime += delta;
  }

  function draw(context) {
    const blinking =
      player.invulnerabilityTime > 0 &&
      Math.floor(player.invulnerabilityTime * 12) % 2 === 0;
    if (blinking) {
      context.save();
      context.globalAlpha = 0.45;
    }

    context.save();
    context.translate(player.x + player.width / 2, player.y);
    context.scale(player.facing, 1);

    const moving = player.grounded && Math.abs(player.velocityX) > 20;
    const walkPhase = moving ? Math.sin(player.animationTime * 10) : 0;
    const idleBob = player.grounded && !moving
      ? Math.sin(player.animationTime * 2.2) * 1.5
      : 0;
    context.translate(0, idleBob);

    context.fillStyle = "rgb(15 18 16 / 32%)";
    context.beginPath();
    context.ellipse(0, player.height + 2 - idleBob, 15, 4, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#232821";
    context.fillRect(-11, 30, 8, 21);
    context.fillRect(3, 30, 8, 21);

    if (moving) {
      context.save();
      context.translate(-7, 48);
      context.rotate(walkPhase * 0.18);
      context.fillRect(-4, 0, 8, 6);
      context.restore();

      context.save();
      context.translate(7, 48);
      context.rotate(-walkPhase * 0.18);
      context.fillRect(-4, 0, 8, 6);
      context.restore();
    } else {
      context.fillRect(-11, 48, 10, 6);
      context.fillRect(3, 48, 10, 6);
    }

    context.fillStyle = "#b5a77f";
    context.fillRect(-13, 19, 26, 15);
    context.fillStyle = "#756f58";
    context.fillRect(-13, 19, 26, 4);

    context.fillStyle = "#d0b58a";
    context.beginPath();
    context.arc(0, 12, 10, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#d8d0b8";
    context.fillRect(-9, 1, 18, 7);
    context.fillStyle = "#3d463a";
    context.fillRect(-7, 7, 14, 4);

    context.fillStyle = "#171915";
    context.fillRect(5, 11, 2, 2);

    const armSwing = moving ? walkPhase * 0.55 : 0;
    context.strokeStyle = "#d0b58a";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-11, 21);
    context.lineTo(-17 - armSwing * 3, 33);
    context.moveTo(11, 21);
    context.lineTo(17 + armSwing * 3, 33);
    context.stroke();

    if (player.attackTime > 0) {
      context.save();
      context.globalAlpha = Math.min(1, player.attackTime / 0.11);
      context.strokeStyle = "#f4d184";
      context.lineWidth = 3;
      context.beginPath();
      context.arc(14, 28, 22, -1.15, 1.15);
      context.stroke();
      context.restore();
    }

    context.restore();

    if (blinking) {
      context.restore();
    }
  }

  return {
    get state() {
      return player;
    },
    reset,
    configureLevel,
    setControlsEnabled(enabled) {
      controlsEnabled = Boolean(enabled);
      if (!controlsEnabled) {
        clearKeys();
        player.velocityX = 0;
        player.velocityY = 0;
      }
    },
    takeDamage,
    restoreHealth,
    setAbilityModifiers,
    setCheckpoint,
    respawnAtCheckpoint,
    setKey,
    update,
    draw,
    handleKeyDown: onKeyDown,
    handleKeyUp: onKeyUp,
    clearKeys,
  };
}

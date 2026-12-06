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
  let worldWidth = 1920;
  let solidSurfaces = getSolidSurfaces();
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

  function reset() {
    controlsEnabled = true;
    abilityModifiers = {
      speedMultiplier: 1,
      jumpMultiplier: 1,
    };
    player.x = spawn.x;
    player.y = spawn.y;
    player.previousX = spawn.x;
    player.previousY = spawn.y;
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
    keys.clear();
  }

  function configureLevel(level) {
    spawn = Object.freeze({
      x: level.spawn.x,
      y: level.spawn.y,
    });
    worldWidth = level.worldWidth;
    solidSurfaces = getSolidSurfaces(level.platforms);
    reset();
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

  function update(deltaSeconds) {
    const delta = Math.min(deltaSeconds, 1 / 20);
    if (!controlsEnabled) {
      player.animationTime += delta;
      return;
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

    player.previousX = player.x;
    player.previousY = player.y;
    player.velocityY += PLAYER_CONFIG.gravity * delta;

    player.x += player.velocityX * delta;
    player.x = Math.max(0, Math.min(worldWidth - player.width, player.x));

    for (const surface of solidSurfaces) {
      if (!overlapOnX(player, surface)) {
        continue;
      }

      if (
        player.velocityX > 0 &&
        player.previousX + player.width <= surface.x &&
        player.x + player.width > surface.x &&
        player.y + player.height > surface.y &&
        player.y < surface.y + surface.height
      ) {
        player.x = surface.x - player.width;
        player.velocityX = 0;
      } else if (
        player.velocityX < 0 &&
        player.previousX >= surface.x + surface.width &&
        player.x < surface.x + surface.width &&
        player.y + player.height > surface.y &&
        player.y < surface.y + surface.height
      ) {
        player.x = surface.x + surface.width;
        player.velocityX = 0;
      }
    }

    player.y += player.velocityY * delta;
    player.grounded = false;

    for (const surface of solidSurfaces) {
      if (!overlapOnX(player, surface)) {
        continue;
      }

      const previousBottom = player.previousY + player.height;
      const nextBottom = player.y + player.height;
      if (
        player.velocityY >= 0 &&
        previousBottom <= surface.y &&
        nextBottom >= surface.y
      ) {
        player.y = surface.y - player.height;
        player.velocityY = 0;
        player.grounded = true;
      } else if (
        player.velocityY < 0 &&
        player.previousY >= surface.y + surface.height &&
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
    setKey,
    update,
    draw,
    handleKeyDown: onKeyDown,
    handleKeyUp: onKeyUp,
    clearKeys,
  };
}

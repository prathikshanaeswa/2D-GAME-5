import { LOGICAL_HEIGHT, WORLD_WIDTH } from "../config.js";
import { getSolidSurfaces } from "../environment/world.js";
import {
  getEnemyTypeConfig,
  getLevelDifficulty,
} from "./enemyConfig.js";

const ENEMY_LAYOUT = Object.freeze([
  {
    id: "walker-1",
    type: "walker",
    x: 310,
    y: 436,
    width: 36,
    height: 36,
    leftBoundary: 270,
    rightBoundary: 390,
    speed: 48,
  },
  {
    id: "walker-2",
    type: "walker",
    x: 1280,
    y: 436,
    width: 36,
    height: 36,
    leftBoundary: 1180,
    rightBoundary: 1460,
    speed: 58,
  },
  {
    id: "flyer-1",
    type: "flyer",
    x: 720,
    y: 230,
    width: 42,
    height: 28,
    leftBoundary: 650,
    rightBoundary: 880,
    speed: 72,
    baseY: 230,
  },
  {
    id: "flyer-2",
    type: "flyer",
    x: 1500,
    y: 210,
    width: 42,
    height: 28,
    leftBoundary: 1420,
    rightBoundary: 1760,
    speed: 82,
    baseY: 210,
  },
]);

const DEFAULT_DETECTION_RANGE = 240;
const DEFAULT_ATTACK_RANGE = 54;
const DEFAULT_ATTACK_COOLDOWN = 1.15;
const DEATH_ANIMATION_DURATION = 0.42;
const FAST_DASH_PERIOD = 1.15;
const FAST_DASH_DURATION = 0.92;

function createEnemy(definition, worldWidth, difficulty) {
  const typeConfig = getEnemyTypeConfig(definition.type);
  const baseHealth = definition.health ?? typeConfig.health;
  const healthBonus = definition.type === "fast" ? 0 : difficulty.healthBonus;
  const maxHealth = Math.max(1, Math.round(baseHealth + healthBonus));
  const baseSpeed = definition.speed ?? 48;

  return {
    ...definition,
    startX: definition.x,
    startY: definition.y,
    baseY: definition.baseY ?? definition.y,
    worldWidth,
    health: maxHealth,
    maxHealth,
    speed:
      baseSpeed *
      (definition.speedMultiplier ?? typeConfig.speedMultiplier) *
      difficulty.speedMultiplier,
    detectionRange:
      (definition.detectionRange ??
        typeConfig.detectionRange ??
        DEFAULT_DETECTION_RANGE) * difficulty.detectionMultiplier,
    attackRange:
      definition.attackRange ?? typeConfig.attackRange ?? DEFAULT_ATTACK_RANGE,
    attackCooldownDuration:
      (definition.attackCooldown ??
        typeConfig.attackCooldown ??
        DEFAULT_ATTACK_COOLDOWN) * difficulty.attackCooldownMultiplier,
    attackCooldown: 0,
    attackAnimationTime: 0,
    attackWindupDuration:
      definition.attackWindup ?? typeConfig.attackWindup ?? 0,
    attackWindupTime: 0,
    hitFlashTime: 0,
    deathTime: 0,
    lastPlayerAttackId: 0,
    behavior: "patrol",
    direction: 1,
    animationTime: 0,
    movementPattern: definition.movementPattern ?? typeConfig.movementPattern,
    movementMode: "idle",
    difficultyTier: difficulty.tier,
  };
}

function overlaps(first, second) {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

export function createEnemySystem({
  onAttack = () => {},
  onHit = () => {},
  onDeath = () => {},
} = {}) {
  let definitions = ENEMY_LAYOUT;
  let worldWidth = WORLD_WIDTH;
  let difficulty = getLevelDifficulty(1);
  let solidSurfaces = getSolidSurfaces();
  let enemies = definitions.map((enemy) =>
    createEnemy(enemy, worldWidth, difficulty),
  );

  function reset() {
    enemies = definitions.map((enemy) =>
      createEnemy(enemy, worldWidth, difficulty),
    );
  }

  function validateLevel(level) {
    if (
      !Number.isFinite(level.worldWidth) ||
      level.worldWidth <= 0 ||
      !Array.isArray(level.enemies)
    ) {
      throw new TypeError("Enemy levels need a positive world width and an enemy list.");
    }

    const levelSurfaces = getSolidSurfaces(level.platforms);
    for (const enemy of level.enemies) {
      getEnemyTypeConfig(enemy.type);
      if (
        !Number.isFinite(enemy.x) ||
        !Number.isFinite(enemy.y) ||
        !Number.isFinite(enemy.width) ||
        !Number.isFinite(enemy.height) ||
        !Number.isFinite(enemy.leftBoundary) ||
        !Number.isFinite(enemy.rightBoundary) ||
        enemy.width <= 0 ||
        enemy.height <= 0
      ) {
        throw new TypeError(`Enemy ${enemy.id} has invalid position or dimensions.`);
      }

      if (
        enemy.x < 0 ||
        enemy.y < 0 ||
        enemy.x + enemy.width > level.worldWidth ||
        enemy.y + enemy.height > LOGICAL_HEIGHT ||
        enemy.x < enemy.leftBoundary ||
        enemy.x + enemy.width > enemy.rightBoundary ||
        enemy.leftBoundary < 0 ||
        enemy.rightBoundary > level.worldWidth
      ) {
        throw new RangeError(`Enemy ${enemy.id} starts outside its playable patrol bounds.`);
      }

      if (levelSurfaces.some((surface) => overlaps(enemy, surface))) {
        throw new Error(`Enemy ${enemy.id} starts inside a solid platform.`);
      }
    }
  }

  function configureLevel(level) {
    validateLevel(level);
    definitions = level.enemies;
    worldWidth = level.worldWidth;
    difficulty = getLevelDifficulty(level.id);
    solidSurfaces = getSolidSurfaces(level.platforms);
    reset();
  }

  function canMoveTo(enemy, nextX, nextY = enemy.y) {
    const nextPosition = { ...enemy, x: nextX, y: nextY };
    return !solidSurfaces.some(
      (surface) =>
        overlaps(nextPosition, surface) &&
        !overlaps(enemy, surface),
    );
  }

  function moveHorizontally(enemy, distance) {
    const minimumX = Math.max(0, enemy.leftBoundary);
    const maximumX = Math.max(
      minimumX,
      Math.min(worldWidth - enemy.width, enemy.rightBoundary - enemy.width),
    );
    const nextX = Math.max(
      minimumX,
      Math.min(maximumX, enemy.x + distance),
    );

    if (canMoveTo(enemy, nextX)) {
      enemy.x = nextX;
      return true;
    }
    return false;
  }

  function moveVertically(enemy, distance) {
    const nextY = Math.max(
      24,
      Math.min(LOGICAL_HEIGHT - enemy.height - 24, enemy.y + distance),
    );
    if (canMoveTo(enemy, enemy.x, nextY)) {
      enemy.y = nextY;
    }
  }

  function getMovementSpeed(enemy) {
    if (enemy.movementPattern === "burst") {
      const isDashing =
        enemy.animationTime % FAST_DASH_PERIOD < FAST_DASH_DURATION;
      enemy.movementMode = isDashing ? "run" : "idle";
      return enemy.speed * (isDashing ? 1.3 : 0.65);
    }

    enemy.movementMode = enemy.movementPattern === "fly"
      ? "fly"
      : enemy.movementPattern === "heavy"
        ? "stomp"
        : enemy.behavior === "chase"
          ? "run"
          : "walk";
    return enemy.speed;
  }

  function patrol(enemy, delta) {
    const speed = getMovementSpeed(enemy);
    const moved = moveHorizontally(
      enemy,
      enemy.direction * speed * delta,
    );
    if (!moved) {
      enemy.direction *= -1;
    }

    const minimumX = Math.max(0, enemy.leftBoundary);
    const maximumX = Math.max(
      minimumX,
      Math.min(worldWidth - enemy.width, enemy.rightBoundary - enemy.width),
    );
    if (enemy.x <= minimumX) {
      enemy.direction = 1;
    } else if (enemy.x >= maximumX) {
      enemy.direction = -1;
    }

    if (enemy.movementPattern === "fly") {
      const targetY =
        enemy.baseY +
        Math.sin(enemy.animationTime * 2.4 + enemy.startX * 0.01) * 18;
      moveVertically(enemy, targetY - enemy.y);
    }
  }

  function chase(enemy, player, delta) {
    const enemyCenterX = enemy.x + enemy.width / 2;
    const playerCenterX = player.x + player.width / 2;
    const direction = Math.sign(playerCenterX - enemyCenterX);

    if (direction !== 0) {
      enemy.direction = direction;
      const speed = getMovementSpeed(enemy) * 1.25;
      moveHorizontally(enemy, direction * speed * delta);
    }

    if (enemy.movementPattern === "fly") {
      const targetY = Math.max(
        enemy.baseY - 72,
        Math.min(enemy.baseY + 72, player.y + player.height / 2 - enemy.height / 2),
      );
      const maxVerticalStep = getMovementSpeed(enemy) * delta;
      const verticalDistance = Math.max(
        -maxVerticalStep,
        Math.min(maxVerticalStep, targetY - enemy.y),
      );
      moveVertically(enemy, verticalDistance);
    }
  }

  function getDistanceToPlayer(enemy, player) {
    const dx = enemy.x + enemy.width / 2 - (player.x + player.width / 2);
    const dy = enemy.y + enemy.height / 2 - (player.y + player.height / 2);
    return Math.hypot(dx, dy);
  }

  function attackPlayer(enemy, player) {
    enemy.behavior = "attack";
    enemy.movementMode = "idle";
    enemy.attackAnimationTime = 0.24;
    enemy.attackCooldown = enemy.attackCooldownDuration;
    onAttack(enemy, player);
  }

  function beginAttack(enemy, player) {
    enemy.direction = Math.sign(
      player.x + player.width / 2 - (enemy.x + enemy.width / 2),
    ) || enemy.direction;

    if (enemy.attackWindupDuration > 0) {
      enemy.behavior = "windup";
      enemy.movementMode = "idle";
      enemy.attackWindupTime = enemy.attackWindupDuration;
    } else {
      attackPlayer(enemy, player);
    }
  }

  function hitByPlayer(enemy, player) {
    if (
      player.attackTime <= 0 ||
      player.attackId === enemy.lastPlayerAttackId
    ) {
      return;
    }

    const reach = 42;
    const hitbox = {
      x: player.facing > 0
        ? player.x + player.width
        : player.x - reach,
      y: player.y + 8,
      width: reach,
      height: player.height - 16,
    };

    if (!overlaps(hitbox, enemy)) {
      return;
    }

    enemy.lastPlayerAttackId = player.attackId;
    enemy.health = Math.max(0, enemy.health - 1);
    enemy.hitFlashTime = 0.18;
    onHit(enemy);

    if (enemy.health === 0) {
      enemy.behavior = "dead";
      enemy.deathTime = DEATH_ANIMATION_DURATION;
      onDeath(enemy);
    }
  }

  function update(deltaSeconds, player = null) {
    const delta = Math.min(Math.max(deltaSeconds, 0), 1 / 20);

    for (let index = enemies.length - 1; index >= 0; index -= 1) {
      const enemy = enemies[index];
      enemy.animationTime += delta;
      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - delta);
      enemy.attackAnimationTime = Math.max(
        0,
        enemy.attackAnimationTime - delta,
      );
      enemy.attackWindupTime = Math.max(0, enemy.attackWindupTime - delta);
      enemy.hitFlashTime = Math.max(0, enemy.hitFlashTime - delta);

      if (enemy.behavior === "dead") {
        enemy.deathTime -= delta;
        if (enemy.deathTime <= 0) {
          enemies.splice(index, 1);
        }
        continue;
      }

      if (player) {
        hitByPlayer(enemy, player);
      }

      if (enemy.behavior === "dead") {
        continue;
      }

      if (player) {
        const distance = getDistanceToPlayer(enemy, player);
        const hasDetectedPlayer = distance <= enemy.detectionRange;
        const stillTrackingPlayer =
          enemy.behavior === "chase" &&
          distance <= enemy.detectionRange * 1.35;

        if (hasDetectedPlayer || stillTrackingPlayer) {
          if (distance <= enemy.attackRange) {
            if (enemy.behavior === "windup") {
              if (enemy.attackWindupTime === 0) {
                attackPlayer(enemy, player);
              }
            } else if (enemy.attackCooldown === 0) {
              beginAttack(enemy, player);
            } else if (enemy.attackAnimationTime > 0) {
              enemy.behavior = "attack";
              enemy.movementMode = "idle";
            } else {
              enemy.behavior = "idle";
              enemy.movementMode = "idle";
            }
          } else {
            enemy.attackWindupTime = 0;
            enemy.behavior = "chase";
            chase(enemy, player, delta);
          }
        } else {
          enemy.attackWindupTime = 0;
          enemy.behavior = "patrol";
          patrol(enemy, delta);
        }
      } else {
        enemy.attackWindupTime = 0;
        enemy.behavior = "patrol";
        patrol(enemy, delta);
      }

      if (player) {
        hitByPlayer(enemy, player);
      }
    }
  }

  function drawHealthBar(context, enemy) {
    const width = 30;
    const height = 4;
    const x = enemy.x + (enemy.width - width) / 2;
    const y = enemy.y - 9;
    context.fillStyle = "rgb(16 18 16 / 85%)";
    context.fillRect(x, y, width, height);
    context.fillStyle = "#d66d5f";
    context.fillRect(
      x,
      y,
      width * (enemy.health / enemy.maxHealth),
      height,
    );
  }

  function drawGroundEnemy(context, enemy) {
    context.save();
    const isFast = enemy.type === "fast";
    const isHeavy = enemy.type === "heavy";
    const isMoving = enemy.movementMode !== "idle";
    const idleBob = isMoving
      ? 0
      : Math.sin(enemy.animationTime * 2.4) * 1.5;
    const legPhase = isMoving
      ? Math.sin(enemy.animationTime * (enemy.movementMode === "run" ? 17 : 9)) * 3
      : 0;
    context.translate(enemy.x + enemy.width / 2, enemy.y + idleBob);
    context.scale(enemy.direction, 1);

    if (isFast && enemy.movementMode === "run") {
      context.strokeStyle = "rgb(117 220 225 / 72%)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-25, 13);
      context.lineTo(-16, 13);
      context.moveTo(-22, 20);
      context.lineTo(-14, 20);
      context.stroke();
    }

    context.fillStyle = isHeavy ? "#35403c" : isFast ? "#246a70" : "#2d3631";
    context.fillRect(isHeavy ? -20 : -14, 10, isHeavy ? 40 : 28, 20);
    if (isHeavy) {
      context.fillStyle = "#626a60";
      context.fillRect(-22, 15, 8, 8);
      context.fillRect(14, 15, 8, 8);
      context.fillStyle = "#292f2b";
      context.fillRect(-18, 30, 36, 7);
    }

    context.fillStyle = isHeavy ? "#777563" : isFast ? "#64c4c0" : "#ad5d43";
    context.beginPath();
    context.arc(0, 8, isHeavy ? 14 : isFast ? 10 : 12, 0, Math.PI * 2);
    context.fill();
    if (isHeavy) {
      context.fillStyle = "#a19d84";
      context.fillRect(-10, -1, 20, 7);
      context.fillStyle = "#bd6553";
      context.fillRect(5, 6, 4, 4);
    } else {
      context.fillStyle = isFast ? "#a5e0d1" : "#d69a63";
      context.fillRect(-7, 4, 14, 7);
      context.fillStyle = "#171915";
      context.fillRect(5, 7, 3, 3);
    }
    context.fillStyle = isHeavy ? "#202723" : "#252920";
    context.fillRect(-12, 28 + legPhase, isHeavy ? 11 : 8, isHeavy ? 11 : 8);
    context.fillRect(4, 28 - legPhase, isHeavy ? 11 : 8, isHeavy ? 11 : 8);
    context.restore();
  }

  function drawFlyer(context, enemy) {
    context.save();
    context.translate(enemy.x + enemy.width / 2, enemy.y);
    context.scale(enemy.direction, 1);

    const wingPhase = Math.sin(enemy.animationTime * 11) * 8;
    context.fillStyle = "#8b708f";
    context.beginPath();
    context.moveTo(-10, 8);
    context.lineTo(-24, -wingPhase);
    context.lineTo(-13, 18);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(10, 8);
    context.lineTo(24, wingPhase);
    context.lineTo(13, 18);
    context.closePath();
    context.fill();
    context.fillStyle = "#b0a2b4";
    context.beginPath();
    context.ellipse(0, 12, 15, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#27212b";
    context.fillRect(8, 9, 3, 3);
    context.restore();
  }

  function draw(context) {
    for (const enemy of enemies) {
      context.save();
      if (enemy.behavior === "dead") {
        context.globalAlpha = Math.max(
          0,
          enemy.deathTime / DEATH_ANIMATION_DURATION,
        );
        const centerX = enemy.x + enemy.width / 2;
        const centerY = enemy.y + enemy.height / 2;
        context.translate(centerX, centerY + 8 * (1 - context.globalAlpha));
        context.scale(0.65 + context.globalAlpha * 0.35, 0.65 + context.globalAlpha * 0.35);
        context.translate(-centerX, -centerY);
      }

      if (enemy.type === "flyer") {
        drawFlyer(context, enemy);
      } else {
        drawGroundEnemy(context, enemy);
      }

      if (enemy.behavior !== "dead" && enemy.health < enemy.maxHealth) {
        drawHealthBar(context, enemy);
      }
      if (enemy.behavior !== "dead" && enemy.hitFlashTime > 0) {
        context.fillStyle = `rgb(255 242 220 / ${Math.min(0.65, enemy.hitFlashTime * 3.5)})`;
        context.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
      }
      if (enemy.behavior === "windup") {
        const warningPulse = 0.45 + Math.sin(enemy.animationTime * 24) * 0.2;
        context.save();
        context.globalAlpha = warningPulse;
        context.strokeStyle = "#f3a45a";
        context.lineWidth = 3;
        context.beginPath();
        context.arc(
          enemy.x + enemy.width / 2 + enemy.direction * 18,
          enemy.y + enemy.height / 2,
          18 + (enemy.attackWindupDuration - enemy.attackWindupTime) * 12,
          enemy.direction > 0 ? -0.9 : Math.PI - 0.9,
          enemy.direction > 0 ? 0.9 : Math.PI + 0.9,
        );
        context.stroke();
        context.restore();
      }
      if (enemy.behavior === "attack") {
        context.strokeStyle = "rgb(244 209 132 / 85%)";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(
          enemy.x + enemy.width / 2 + enemy.direction * 16,
          enemy.y + enemy.height / 2,
          22,
          enemy.direction > 0 ? -1.05 : Math.PI - 1.05,
          enemy.direction > 0 ? 1.05 : Math.PI + 1.05,
        );
        context.stroke();
      }
      context.restore();
    }
  }

  function checkPlayerCollision(player) {
    for (const enemy of enemies) {
      if (enemy.behavior !== "dead" && overlaps(player, enemy)) {
        return enemy;
      }
    }
    return null;
  }

  return {
    reset,
    configureLevel,
    update,
    draw,
    checkPlayerCollision,
    get state() {
      return enemies.map((enemy) => ({
        id: enemy.id,
        type: enemy.type,
        x: enemy.x,
        y: enemy.y,
        width: enemy.width,
        height: enemy.height,
        health: enemy.health,
        maxHealth: enemy.maxHealth,
        behavior: enemy.behavior,
        speed: enemy.speed,
        detectionRange: enemy.detectionRange,
        attackCooldown: enemy.attackCooldownDuration,
        attackWindup: enemy.attackWindupDuration,
        movementPattern: enemy.movementPattern,
        movementMode: enemy.movementMode,
        difficultyTier: enemy.difficultyTier,
      }));
    },
  };
}

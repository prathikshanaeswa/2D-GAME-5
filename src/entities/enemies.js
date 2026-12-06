import { LOGICAL_HEIGHT, WORLD_WIDTH } from "../config.js";
import { getSolidSurfaces } from "../environment/world.js";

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

function createEnemy(definition, worldWidth) {
  const maxHealth = definition.health ?? 2;
  return {
    ...definition,
    startX: definition.x,
    startY: definition.y,
    baseY: definition.baseY ?? definition.y,
    worldWidth,
    health: maxHealth,
    maxHealth,
    detectionRange: definition.detectionRange ?? DEFAULT_DETECTION_RANGE,
    attackRange: definition.attackRange ?? DEFAULT_ATTACK_RANGE,
    attackCooldownDuration:
      definition.attackCooldown ?? DEFAULT_ATTACK_COOLDOWN,
    attackCooldown: 0,
    attackAnimationTime: 0,
    hitFlashTime: 0,
    deathTime: 0,
    lastPlayerAttackId: 0,
    behavior: "patrol",
    direction: 1,
    animationTime: 0,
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
  let solidSurfaces = getSolidSurfaces();
  let enemies = definitions.map((enemy) => createEnemy(enemy, worldWidth));

  function reset() {
    enemies = definitions.map((enemy) => createEnemy(enemy, worldWidth));
  }

  function configureLevel(level) {
    definitions = level.enemies;
    worldWidth = level.worldWidth;
    solidSurfaces = getSolidSurfaces(level.platforms);
    reset();
  }

  function canMoveTo(enemy, nextX) {
    const nextPosition = { ...enemy, x: nextX };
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

  function patrol(enemy, delta) {
    const moved = moveHorizontally(
      enemy,
      enemy.direction * enemy.speed * delta,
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

    if (enemy.type === "flyer") {
      enemy.y =
        enemy.baseY +
        Math.sin(enemy.animationTime * 2.4 + enemy.startX * 0.01) * 18;
    }
  }

  function chase(enemy, player, delta) {
    const enemyCenterX = enemy.x + enemy.width / 2;
    const playerCenterX = player.x + player.width / 2;
    const direction = Math.sign(playerCenterX - enemyCenterX);

    if (direction !== 0) {
      enemy.direction = direction;
      moveHorizontally(enemy, direction * enemy.speed * 1.55 * delta);
    }

    if (enemy.type === "flyer") {
      const targetY = Math.max(
        enemy.baseY - 72,
        Math.min(enemy.baseY + 72, player.y + player.height / 2 - enemy.height / 2),
      );
      const maxVerticalStep = enemy.speed * delta;
      enemy.y += Math.max(
        -maxVerticalStep,
        Math.min(maxVerticalStep, targetY - enemy.y),
      );
      enemy.y = Math.max(
        24,
        Math.min(LOGICAL_HEIGHT - enemy.height - 24, enemy.y),
      );
    }
  }

  function getDistanceToPlayer(enemy, player) {
    const dx = enemy.x + enemy.width / 2 - (player.x + player.width / 2);
    const dy = enemy.y + enemy.height / 2 - (player.y + player.height / 2);
    return Math.hypot(dx, dy);
  }

  function attackPlayer(enemy, player) {
    enemy.behavior = "attack";
    enemy.attackAnimationTime = 0.24;
    enemy.attackCooldown = enemy.attackCooldownDuration;
    onAttack(enemy, player);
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
          enemy.behavior = "chase";
          if (distance <= enemy.attackRange) {
            if (enemy.attackCooldown === 0) {
              attackPlayer(enemy, player);
            } else if (enemy.attackAnimationTime > 0) {
              enemy.behavior = "attack";
            }
          } else {
            chase(enemy, player, delta);
          }
        } else {
          enemy.behavior = "patrol";
          patrol(enemy, delta);
        }
      } else {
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

  function drawWalker(context, enemy) {
    context.save();
    context.translate(enemy.x + enemy.width / 2, enemy.y);
    context.scale(enemy.direction, 1);

    const moving = enemy.behavior === "patrol" || enemy.behavior === "chase";
    const legPhase = moving ? Math.sin(enemy.animationTime * 9) * 3 : 0;
    context.fillStyle = "#2d3631";
    context.fillRect(-14, 10, 28, 20);
    context.fillStyle = "#ad5d43";
    context.beginPath();
    context.arc(0, 8, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#d69a63";
    context.fillRect(-7, 4, 14, 7);
    context.fillStyle = "#171915";
    context.fillRect(5, 7, 3, 3);
    context.fillStyle = "#252920";
    context.fillRect(-11, 28 + legPhase, 8, 8);
    context.fillRect(3, 28 - legPhase, 8, 8);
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
        context.translate(0, 7 * (1 - context.globalAlpha));
      } else if (enemy.hitFlashTime > 0) {
        context.globalAlpha = 0.62;
      }

      if (enemy.type === "walker") {
        drawWalker(context, enemy);
      } else {
        drawFlyer(context, enemy);
      }

      if (enemy.behavior !== "dead" && enemy.health < enemy.maxHealth) {
        drawHealthBar(context, enemy);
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
        health: enemy.health,
        maxHealth: enemy.maxHealth,
        behavior: enemy.behavior,
      }));
    },
  };
}

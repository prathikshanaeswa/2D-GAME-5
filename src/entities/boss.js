import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "../config.js";
import { getSolidSurfaces } from "../environment/world.js";
import { isVisibleInCamera } from "../rendering/visibility.js";

const INTRO_DURATION = 2.25;
const DEFEAT_DURATION = 1.4;
const ATTACK_COOLDOWN = 2.35;
const ATTACK_WINDUP = 0.9;
const ATTACK_RECOVERY = 0.42;
const DAMAGE_FLASH_DURATION = 0.2;
const IMPACT_DURATION = 0.48;

function overlaps(first, second) {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

function snapshot(boss) {
  if (!boss) {
    return null;
  }

  return {
    id: boss.id,
    name: boss.name,
    x: boss.x,
    y: boss.y,
    width: boss.width,
    height: boss.height,
    health: boss.health,
    displayedHealth: boss.displayedHealth,
    maxHealth: boss.maxHealth,
    phase: boss.phase,
    attackType: boss.attackType,
    attackWindupTime: boss.attackWindupTime,
    attackWindupDuration: ATTACK_WINDUP,
    impactTime: boss.impactTime,
    hitFlashTime: boss.hitFlashTime,
    rewardPoints: boss.rewardPoints,
  };
}

function createEncounter(definition) {
  return {
    ...definition,
    health: definition.maxHealth,
    displayedHealth: definition.maxHealth,
    phase: "dormant",
    introTime: 0,
    attackType: "ground-slam",
    attackCycle: 0,
    attackCooldown: 0.6,
    attackWindupTime: 0,
    phaseTime: 0,
    impactTime: 0,
    hitFlashTime: 0,
    defeatTime: 0,
    animationTime: 0,
    direction: -1,
    lastPlayerAttackId: 0,
    defeatEventSent: false,
    defeatAnimationComplete: false,
  };
}

function playerIsGroundedInBossZone(player, boss) {
  return (
    player.y + player.height >= boss.y + boss.height - 26 &&
    player.y < boss.y + boss.height
  );
}

export function createBossSystem({
  onAttack = () => {},
  onHit = () => {},
  onDefeat = () => {},
} = {}) {
  let boss = null;

  function configureLevel(level) {
    if (!level || !Number.isFinite(level.worldWidth) || level.worldWidth <= 0) {
      throw new TypeError("Boss levels need a positive world width.");
    }

    if (!level.boss) {
      boss = null;
      return;
    }

    const definition = level.boss;
    if (
      typeof definition.id !== "string" ||
      !/^[a-z0-9][a-z0-9-]*$/.test(definition.id) ||
      typeof definition.name !== "string" ||
      !definition.name.trim() ||
      !Number.isFinite(definition.x) ||
      !Number.isFinite(definition.y) ||
      !Number.isFinite(definition.width) ||
      !Number.isFinite(definition.height) ||
      !Number.isFinite(definition.triggerX) ||
      !Number.isSafeInteger(definition.maxHealth) ||
      definition.maxHealth <= 0 ||
      !Number.isSafeInteger(definition.rewardPoints) ||
      definition.rewardPoints <= 0
    ) {
      throw new TypeError("Boss definitions need valid identity, bounds, health, and rewards.");
    }

    if (
      definition.x < 0 ||
      definition.y < 0 ||
      definition.width <= 0 ||
      definition.height <= 0 ||
      definition.x + definition.width > level.worldWidth ||
      definition.y + definition.height > LOGICAL_HEIGHT ||
      definition.triggerX < 0 ||
      definition.triggerX > level.worldWidth
    ) {
      throw new RangeError(`Boss ${definition.id} is outside the playable world.`);
    }

    const intersectsSurface = getSolidSurfaces(level.platforms).some((surface) =>
      overlaps(definition, surface),
    );
    if (intersectsSurface) {
      throw new Error(`Boss ${definition.id} starts inside a solid surface.`);
    }

    boss = createEncounter(definition);
  }

  function beginIntroduction(player) {
    if (
      !boss ||
      boss.phase !== "dormant" ||
      player.x + player.width < boss.triggerX
    ) {
      return false;
    }

    boss.phase = "intro";
    boss.introTime = INTRO_DURATION;
    return true;
  }

  function updateVisualTimers(delta) {
    boss.animationTime += delta;
    boss.hitFlashTime = Math.max(0, boss.hitFlashTime - delta);
    boss.impactTime = Math.max(0, boss.impactTime - delta);
    const healthSmoothing = 1 - Math.exp(-delta * 7);
    boss.displayedHealth +=
      (boss.health - boss.displayedHealth) * healthSmoothing;
  }

  function updateIntroduction(delta) {
    if (!boss || boss.phase !== "intro") {
      return false;
    }

    updateVisualTimers(delta);
    boss.introTime = Math.max(0, boss.introTime - delta);
    if (boss.introTime > 0) {
      return false;
    }

    boss.phase = "idle";
    return true;
  }

  function damageFromPlayer(player) {
    if (
      player.attackTime <= 0 ||
      player.attackId === boss.lastPlayerAttackId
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
    if (!overlaps(hitbox, boss)) {
      return;
    }

    boss.lastPlayerAttackId = player.attackId;
    boss.health = Math.max(0, boss.health - 1);
    boss.hitFlashTime = DAMAGE_FLASH_DURATION;
    onHit(snapshot(boss));

    if (boss.health === 0) {
      boss.phase = "defeated";
      boss.defeatTime = DEFEAT_DURATION;
      boss.attackWindupTime = 0;
      boss.impactTime = 0;
      if (!boss.defeatEventSent) {
        boss.defeatEventSent = true;
        onDefeat(snapshot(boss));
      }
    }
  }

  function isInsideAttack(player) {
    if (!playerIsGroundedInBossZone(player, boss)) {
      return false;
    }

    const playerCenter = player.x + player.width / 2;
    const bossCenter = boss.x + boss.width / 2;
    const offsetInFacingDirection = (playerCenter - bossCenter) * boss.direction;
    if (boss.attackType === "ground-slam") {
      return offsetInFacingDirection >= 0 && offsetInFacingDirection <= 155;
    }

    return Math.abs(playerCenter - bossCenter) <= 225;
  }

  function beginAttack(player) {
    boss.attackType = boss.attackCycle % 2 === 0
      ? "ground-slam"
      : "grain-burst";
    boss.attackCycle += 1;
    boss.direction = Math.sign(
      player.x + player.width / 2 - (boss.x + boss.width / 2),
    ) || boss.direction;
    boss.phase = "windup";
    boss.attackWindupTime = ATTACK_WINDUP;
  }

  function update(deltaSeconds, player) {
    if (!boss) {
      return false;
    }

    const delta = Math.min(Math.max(deltaSeconds, 0), 1 / 20);
    updateVisualTimers(delta);

    if (boss.phase === "defeated") {
      boss.defeatTime = Math.max(0, boss.defeatTime - delta);
      if (boss.defeatTime === 0 && !boss.defeatAnimationComplete) {
        boss.defeatAnimationComplete = true;
        return true;
      }
      return false;
    }

    if (boss.phase === "dormant" || boss.phase === "intro" || !player) {
      return false;
    }

    boss.direction = Math.sign(
      player.x + player.width / 2 - (boss.x + boss.width / 2),
    ) || boss.direction;
    damageFromPlayer(player);
    if (boss.phase === "defeated") {
      return false;
    }

    if (boss.phase === "windup") {
      boss.attackWindupTime = Math.max(
        0,
        boss.attackWindupTime - delta,
      );
      if (boss.attackWindupTime === 0) {
        boss.phase = "recovery";
        boss.phaseTime = ATTACK_RECOVERY;
        boss.attackCooldown = ATTACK_COOLDOWN;
        boss.impactTime = IMPACT_DURATION;
        onAttack(snapshot(boss), boss.attackType, isInsideAttack(player));
      }
      return false;
    }

    if (boss.phase === "recovery") {
      boss.phaseTime = Math.max(0, boss.phaseTime - delta);
      if (boss.phaseTime === 0) {
        boss.phase = "idle";
      }
      return false;
    }

    boss.attackCooldown = Math.max(0, boss.attackCooldown - delta);
    const horizontalDistance = Math.abs(
      player.x + player.width / 2 - (boss.x + boss.width / 2),
    );
    if (boss.attackCooldown === 0 && horizontalDistance <= 310) {
      beginAttack(player);
    }
    return false;
  }

  function checkPlayerCollision(player) {
    if (
      !boss ||
      !["idle", "windup", "recovery"].includes(boss.phase) ||
      !overlaps(player, boss)
    ) {
      return null;
    }
    return snapshot(boss);
  }

  function drawBossBody(context) {
    const isWindingUp = boss.phase === "windup";
    const bob = boss.phase === "idle"
      ? Math.sin(boss.animationTime * 2.6) * 2
      : 0;
    context.save();
    context.translate(boss.x + boss.width / 2, boss.y + bob);
    context.scale(boss.direction, 1);

    context.fillStyle = "#242721";
    context.fillRect(-28, 54, 18, 30);
    context.fillRect(10, 54, 18, 30);
    context.fillStyle = "#5b4938";
    context.beginPath();
    context.moveTo(-44, 13);
    context.lineTo(-34, -9);
    context.lineTo(-18, -22);
    context.lineTo(18, -22);
    context.lineTo(34, -9);
    context.lineTo(44, 13);
    context.lineTo(36, 61);
    context.lineTo(22, 75);
    context.lineTo(-22, 75);
    context.lineTo(-36, 61);
    context.closePath();
    context.fill();

    context.fillStyle = "#817052";
    context.fillRect(-37, 5, 74, 9);
    context.fillStyle = "#aa7744";
    context.fillRect(-30, 18, 60, 6);
    context.fillStyle = "#362e25";
    context.fillRect(-24, 27, 48, 23);
    context.fillStyle = boss.hitFlashTime > 0 ? "#fff0ce" : "#f0c46d";
    context.fillRect(-18, 31, 8, 6);
    context.fillRect(10, 31, 8, 6);
    context.fillStyle = "#d5964f";
    context.fillRect(-9, 41, 18, 5);

    context.fillStyle = "#473a2d";
    context.beginPath();
    context.moveTo(-40, 4);
    context.lineTo(-54, isWindingUp ? -27 : 24);
    context.lineTo(-40, 35);
    context.closePath();
    context.fill();
    context.fillStyle = "#b88745";
    context.fillRect(-56, isWindingUp ? -30 : 21, 14, 15);
    context.fillStyle = "#d6b074";
    context.fillRect(-5, -31, 10, 10);
    context.restore();
  }

  function drawTelegraph(context) {
    if (boss.phase !== "windup") {
      return;
    }

    const progress = 1 - boss.attackWindupTime / ATTACK_WINDUP;
    context.save();
    context.globalAlpha = 0.45 + Math.sin(boss.animationTime * 22) * 0.2;
    context.lineWidth = 4;
    context.strokeStyle = "#ffb55e";
    context.fillStyle = "rgb(255 148 66 / 18%)";

    if (boss.attackType === "ground-slam") {
      const startX = boss.x + boss.width / 2 + boss.direction * 12;
      const width = 155;
      context.fillRect(
        boss.direction > 0 ? startX : startX - width,
        boss.y + boss.height - 19,
        width,
        14,
      );
      context.beginPath();
      context.moveTo(startX, boss.y + boss.height - 27);
      context.lineTo(
        startX + boss.direction * (30 + progress * 18),
        boss.y + boss.height - 27,
      );
      context.stroke();
    } else {
      context.beginPath();
      context.arc(
        boss.x + boss.width / 2,
        boss.y + boss.height - 3,
        30 + progress * 195,
        0,
        Math.PI * 2,
      );
      context.stroke();
    }
    context.restore();
  }

  function drawImpact(context) {
    if (boss.impactTime <= 0) {
      return;
    }

    const progress = 1 - boss.impactTime / IMPACT_DURATION;
    context.save();
    context.globalAlpha = 1 - progress;
    context.strokeStyle = "#ffd27b";
    context.lineWidth = 4 - progress * 2;
    context.beginPath();
    context.ellipse(
      boss.x + boss.width / 2,
      boss.y + boss.height - 2,
      24 + progress * (boss.attackType === "ground-slam" ? 160 : 225),
      8 + progress * 16,
      0,
      0,
      Math.PI * 2,
    );
    context.stroke();
    context.restore();
  }

  function draw(context, cameraX = 0) {
    if (
      !boss ||
      boss.defeatAnimationComplete ||
      !isVisibleInCamera(boss, cameraX, 80)
    ) {
      return;
    }

    context.save();
    if (boss.phase === "defeated") {
      const visibility = boss.defeatTime / DEFEAT_DURATION;
      context.globalAlpha = visibility;
      context.translate(
        boss.x + boss.width / 2,
        boss.y + boss.height / 2 + (1 - visibility) * 24,
      );
      context.scale(0.7 + visibility * 0.3, 0.7 + visibility * 0.3);
      context.translate(
        -(boss.x + boss.width / 2),
        -(boss.y + boss.height / 2),
      );
    }

    drawBossBody(context);
    drawTelegraph(context);
    drawImpact(context);
    if (boss.hitFlashTime > 0 && boss.phase !== "defeated") {
      context.fillStyle = `rgb(255 244 222 / ${Math.min(0.68, boss.hitFlashTime * 3.4)})`;
      context.fillRect(boss.x, boss.y, boss.width, boss.height);
    }
    context.restore();
  }

  function drawHealthBar(context) {
    if (!boss || boss.phase === "dormant" || boss.phase === "defeated") {
      return;
    }

    const width = Math.min(LOGICAL_WIDTH - 48, 720);
    const x = (LOGICAL_WIDTH - width) / 2;
    const y = 116;
    const height = 14;
    const currentWidth = width * (boss.health / boss.maxHealth);
    const displayedWidth = width * (boss.displayedHealth / boss.maxHealth);

    context.save();
    context.fillStyle = "rgb(18 19 16 / 90%)";
    context.fillRect(x - 10, y - 28, width + 20, 54);
    context.strokeStyle = "rgb(230 173 77 / 74%)";
    context.lineWidth = 1;
    context.strokeRect(x - 9.5, y - 27.5, width + 19, 53);
    context.fillStyle = "#f0eadc";
    context.font = "700 14px Segoe UI, sans-serif";
    context.textAlign = "left";
    context.fillText(boss.name.toUpperCase(), x, y - 9);
    context.textAlign = "right";
    context.fillText(
      `${boss.health} / ${boss.maxHealth}`,
      x + width,
      y - 9,
    );
    context.fillStyle = "#282922";
    context.fillRect(x, y, width, height);
    context.fillStyle = "#d9a64f";
    context.fillRect(x, y, displayedWidth, height);
    context.fillStyle = "#ad4e43";
    context.fillRect(x, y, currentWidth, height);
    context.restore();
  }

  function reset() {
    boss = null;
  }

  return {
    configureLevel,
    beginIntroduction,
    updateIntroduction,
    update,
    checkPlayerCollision,
    draw,
    drawHealthBar,
    reset,
    get state() {
      return snapshot(boss);
    },
  };
}

import { WORLD_WIDTH } from "../config.js";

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

export function createEnemySystem() {
  let enemies = ENEMY_LAYOUT.map((enemy) => ({
    ...enemy,
    startX: enemy.x,
    startY: enemy.y,
    direction: 1,
    animationTime: 0,
  }));

  function reset() {
    for (const enemy of enemies) {
      enemy.x = enemy.startX;
      enemy.y = enemy.startY;
      enemy.direction = 1;
      enemy.animationTime = 0;
    }
  }

  function configureLevel(level) {
    enemies = level.enemies.map((enemy) => ({
      ...enemy,
      startX: enemy.x,
      startY: enemy.y,
      direction: 1,
      animationTime: 0,
    }));
  }

  function update(deltaSeconds) {
    const delta = Math.min(deltaSeconds, 1 / 20);

    for (const enemy of enemies) {
      enemy.animationTime += delta;

      if (enemy.type === "walker") {
        enemy.x += enemy.direction * enemy.speed * delta;
        if (enemy.x <= enemy.leftBoundary) {
          enemy.x = enemy.leftBoundary;
          enemy.direction = 1;
        } else if (enemy.x + enemy.width >= enemy.rightBoundary) {
          enemy.x = enemy.rightBoundary - enemy.width;
          enemy.direction = -1;
        }
      } else {
        enemy.x += enemy.direction * enemy.speed * delta;
        if (enemy.x <= enemy.leftBoundary) {
          enemy.x = enemy.leftBoundary;
          enemy.direction = 1;
        } else if (enemy.x + enemy.width >= enemy.rightBoundary) {
          enemy.x = enemy.rightBoundary - enemy.width;
          enemy.direction = -1;
        }
        enemy.y =
          enemy.baseY +
          Math.sin(enemy.animationTime * 2.4 + enemy.startX * 0.01) * 18;
      }

      enemy.x = Math.max(0, Math.min(WORLD_WIDTH - enemy.width, enemy.x));
    }
  }

  function overlapsPlayer(player, enemy) {
    return (
      player.x < enemy.x + enemy.width &&
      player.x + player.width > enemy.x &&
      player.y < enemy.y + enemy.height &&
      player.y + player.height > enemy.y
    );
  }

  function drawWalker(context, enemy) {
    context.save();
    context.translate(enemy.x + enemy.width / 2, enemy.y);
    context.scale(enemy.direction, 1);

    const legPhase = Math.sin(enemy.animationTime * 9) * 3;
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
    context.lineTo(-24, 0 - wingPhase);
    context.lineTo(-13, 18);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(10, 8);
    context.lineTo(24, 0 + wingPhase);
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
      if (enemy.type === "walker") {
        drawWalker(context, enemy);
      } else {
        drawFlyer(context, enemy);
      }
    }
  }

  function checkPlayerCollision(player) {
    for (const enemy of enemies) {
      if (overlapsPlayer(player, enemy)) {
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
  };
}

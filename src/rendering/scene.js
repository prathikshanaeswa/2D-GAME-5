import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  WORLD_WIDTH,
} from "../config.js";
import {
  drawBackground,
  drawGround,
  drawPlatforms,
} from "../environment/world.js";

const SILOS = [
  { x: 48, y: 145, width: 205, height: 325, grainLevel: 0.6 },
  { x: 286, y: 203, width: 164, height: 267, grainLevel: 0.72 },
  { x: 715, y: 166, width: 197, height: 304, grainLevel: 0.55 },
];
const THEMED_LEVELS = new Set([
  "rock",
  "garden",
  "bridge",
  "crystal",
  "sky",
  "hills",
  "ruins",
  "mountain",
  "final",
]);

function drawBackWall(context) {
  const wall = context.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  wall.addColorStop(0, "rgb(23 27 25 / 0%)");
  wall.addColorStop(0.58, "rgb(52 53 46 / 38%)");
  wall.addColorStop(1, "rgb(71 60 46 / 72%)");
  context.fillStyle = wall;
  context.fillRect(0, 280, LOGICAL_WIDTH, LOGICAL_HEIGHT - 280);

  context.fillStyle = "rgb(11 13 12 / 36%)";
  for (let x = 24; x < LOGICAL_WIDTH; x += 96) {
    context.fillRect(x, 112, 2, 346);
  }
  context.strokeStyle = "rgb(198 183 151 / 12%)";
  context.lineWidth = 1;
  for (let y = 132; y < 460; y += 72) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(LOGICAL_WIDTH, y);
    context.stroke();
  }
}

function drawSilo(context, silo, index) {
  const { x, y, width, height, grainLevel } = silo;

  context.fillStyle = "#191b18";
  context.beginPath();
  context.moveTo(x - 10, y + 34);
  context.lineTo(x + width / 2, y);
  context.lineTo(x + width + 10, y + 34);
  context.closePath();
  context.fill();

  const shell = context.createLinearGradient(x, y, x + width, y);
  shell.addColorStop(0, "#292a25");
  shell.addColorStop(0.14, index === 1 ? "#695943" : "#554733");
  shell.addColorStop(0.82, index === 1 ? "#4c4434" : "#453d30");
  shell.addColorStop(1, "#242621");
  context.fillStyle = shell;
  context.fillRect(x, y + 32, width, height - 32);

  context.save();
  context.beginPath();
  context.rect(x + 24, y + 44, width - 48, height - 60);
  context.clip();
  context.fillStyle = "#24251f";
  context.fillRect(x + 24, y + 44, width - 48, height - 60);

  const grainTop = y + 44 + (height - 60) * (1 - grainLevel);
  const grain = context.createLinearGradient(0, grainTop, 0, y + height);
  grain.addColorStop(0, "#b47d3e");
  grain.addColorStop(0.35, "#8d5d31");
  grain.addColorStop(1, "#513923");
  context.fillStyle = grain;
  context.beginPath();
  context.moveTo(x + 24, grainTop + 18);
  context.quadraticCurveTo(
    x + width * 0.5,
    grainTop - 15,
    x + width - 24,
    grainTop + 12,
  );
  context.lineTo(x + width - 24, y + height);
  context.lineTo(x + 24, y + height);
  context.closePath();
  context.fill();

  context.fillStyle = "rgb(245 198 116 / 24%)";
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      const grainX = x + 36 + column * 23 + (row % 2) * 7;
      const grainY = grainTop + 35 + row * 22;
      if (grainX < x + width - 30 && grainY < y + height - 12) {
        context.fillRect(grainX, grainY, 2, 2);
      }
    }
  }
  context.restore();

  context.fillStyle = "rgb(15 16 14 / 44%)";
  context.fillRect(x + 13, y + 44, 8, height - 56);
  context.fillRect(x + width - 21, y + 44, 8, height - 56);
  context.strokeStyle = "rgb(201 177 132 / 32%)";
  context.lineWidth = 2;
  for (let bandY = y + 69; bandY < y + height - 8; bandY += 48) {
    context.beginPath();
    context.moveTo(x + 2, bandY);
    context.lineTo(x + width - 2, bandY);
    context.stroke();
  }

  context.fillStyle = "#77705d";
  context.fillRect(x - 2, y + 30, width + 4, 6);
  context.fillStyle = "#292b26";
  context.fillRect(x - 5, y + height - 8, width + 10, 9);
}

function drawSunOpeningAndBeam(context) {
  context.save();
  context.globalCompositeOperation = "screen";
  const beam = context.createLinearGradient(655, 35, 510, 470);
  beam.addColorStop(0, "rgb(255 215 137 / 38%)");
  beam.addColorStop(0.3, "rgb(246 187 97 / 18%)");
  beam.addColorStop(1, "rgb(237 166 75 / 0%)");
  context.fillStyle = beam;
  context.beginPath();
  context.moveTo(601, 43);
  context.lineTo(715, 43);
  context.lineTo(824, 470);
  context.lineTo(276, 470);
  context.closePath();
  context.fill();
  context.restore();

  context.fillStyle = "#111411";
  context.fillRect(594, 0, 128, 83);
  const opening = context.createLinearGradient(0, 8, 0, 75);
  opening.addColorStop(0, "#f5ca7a");
  opening.addColorStop(0.45, "#d3944b");
  opening.addColorStop(1, "#533c28");
  context.fillStyle = opening;
  context.fillRect(606, 0, 104, 67);
  context.fillStyle = "#292b26";
  context.fillRect(590, 67, 136, 12);
  context.fillRect(590, 0, 8, 82);
  context.fillRect(718, 0, 8, 82);
  context.fillStyle = "rgb(255 226 161 / 75%)";
  context.fillRect(610, 58, 96, 3);
}

function drawChute(context, points) {
  const metal = context.createLinearGradient(points[0].x, points[0].y, points[2].x, points[2].y);
  metal.addColorStop(0, "#777362");
  metal.addColorStop(0.42, "#4a4b43");
  metal.addColorStop(1, "#292c28");

  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index].x, points[index].y);
  }
  context.closePath();
  context.fillStyle = metal;
  context.fill();
  context.strokeStyle = "rgb(198 185 154 / 65%)";
  context.lineWidth = 2;
  context.stroke();

  context.strokeStyle = "rgb(20 22 20 / 72%)";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(points[0].x + 7, points[0].y + 6);
  context.lineTo(points[3].x + 8, points[3].y - 5);
  context.stroke();
}

function drawSupportBeams(context) {
  const supports = [30, 260, 698, 930];
  for (const x of supports) {
    const beam = context.createLinearGradient(x, 0, x + 12, 0);
    beam.addColorStop(0, "#282b27");
    beam.addColorStop(0.45, "#827b68");
    beam.addColorStop(1, "#393b35");
    context.fillStyle = beam;
    context.fillRect(x, 84, 12, 386);

    context.strokeStyle = "rgb(207 194 160 / 46%)";
    context.lineWidth = 1;
    for (let y = 112; y < 450; y += 38) {
      context.beginPath();
      context.moveTo(x - 3, y);
      context.lineTo(x + 15, y + 29);
      context.moveTo(x + 15, y);
      context.lineTo(x - 3, y + 29);
      context.stroke();
    }
  }

  context.strokeStyle = "#5b5b50";
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(0, 111);
  context.lineTo(LOGICAL_WIDTH, 111);
  context.moveTo(0, 462);
  context.lineTo(LOGICAL_WIDTH, 462);
  context.stroke();
  context.strokeStyle = "rgb(199 187 158 / 60%)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, 107);
  context.lineTo(LOGICAL_WIDTH, 107);
  context.stroke();
}

function drawHopper(context) {
  context.fillStyle = "#272a26";
  context.beginPath();
  context.moveTo(420, 400);
  context.lineTo(540, 400);
  context.lineTo(516, 450);
  context.lineTo(444, 450);
  context.closePath();
  context.fill();
  context.strokeStyle = "#88816c";
  context.lineWidth = 4;
  context.stroke();

  const auger = context.createLinearGradient(0, 450, 0, 480);
  auger.addColorStop(0, "#55564d");
  auger.addColorStop(0.5, "#292c28");
  auger.addColorStop(1, "#181a17");
  context.fillStyle = auger;
  context.fillRect(376, 449, 208, 27);
  context.strokeStyle = "rgb(223 176 95 / 72%)";
  context.lineWidth = 2;
  for (let x = 391; x < 565; x += 24) {
    context.beginPath();
    context.moveTo(x, 452);
    context.lineTo(x + 13, 473);
    context.stroke();
  }
  context.fillStyle = "#b88745";
  context.fillRect(452, 405, 56, 4);
}

function drawFloorAndAtmosphere(context) {
  context.strokeStyle = "rgb(198 178 140 / 16%)";
  context.lineWidth = 1;
  for (let x = 15; x < LOGICAL_WIDTH; x += 60) {
    context.beginPath();
    context.moveTo(x, 495);
    context.lineTo(x + 28, 495);
    context.stroke();
  }

  context.fillStyle = "rgb(255 212 135 / 48%)";
  for (const [x, y, size] of [
    [120, 183, 2],
    [244, 246, 3],
    [362, 151, 2],
    [546, 210, 2],
    [771, 165, 3],
    [846, 258, 2],
    [633, 272, 2],
  ]) {
    context.fillRect(x, y, size, size);
  }

  const vignette = context.createRadialGradient(490, 260, 145, 490, 260, 660);
  vignette.addColorStop(0, "rgb(0 0 0 / 0%)");
  vignette.addColorStop(1, "rgb(0 0 0 / 47%)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
}

let cachedStaticScene = null;
let cachedStaticSceneLevel = null;
let cachedStaticSceneScaleX = 0;
let cachedStaticSceneScaleY = 0;

function drawStaticElevatorScene(context, level) {
  context.save();
  drawBackWall(context);
  for (let index = 0; index < SILOS.length; index += 1) {
    drawSilo(context, SILOS[index], index);
  }
  drawSunOpeningAndBeam(context);
  drawChute(context, [
    { x: 218, y: 246 },
    { x: 255, y: 246 },
    { x: 456, y: 405 },
    { x: 433, y: 420 },
  ]);
  drawChute(context, [
    { x: 702, y: 245 },
    { x: 739, y: 245 },
    { x: 527, y: 420 },
    { x: 504, y: 405 },
  ]);
  drawPlatforms(context, level?.platforms);
  drawSupportBeams(context);
  drawHopper(context);
  drawGround(context, level?.worldWidth);
  drawFloorAndAtmosphere(context);

  context.save();
  context.translate(960, 0);
  for (let index = 0; index < SILOS.length; index += 1) {
    drawSilo(context, SILOS[index], index);
  }
  drawSunOpeningAndBeam(context);
  drawChute(context, [
    { x: 218, y: 246 },
    { x: 255, y: 246 },
    { x: 456, y: 405 },
    { x: 433, y: 420 },
  ]);
  drawChute(context, [
    { x: 702, y: 245 },
    { x: 739, y: 245 },
    { x: 527, y: 420 },
    { x: 504, y: 405 },
  ]);
  drawSupportBeams(context);
  drawHopper(context);
  context.restore();
  context.restore();
}

function getStaticScene(context, level) {
  const transform = context.getTransform?.();
  const scaleX = Math.abs(transform?.a ?? 1);
  const scaleY = Math.abs(transform?.d ?? 1);
  const worldWidth = Math.max(
    LOGICAL_WIDTH * 2,
    level?.worldWidth ?? WORLD_WIDTH,
  );
  const canvasWidth = Math.ceil(worldWidth * scaleX);
  const canvasHeight = Math.ceil(LOGICAL_HEIGHT * scaleY);
  if (
    cachedStaticScene &&
    cachedStaticSceneLevel === level &&
    cachedStaticScene.width === canvasWidth &&
    cachedStaticScene.height === canvasHeight &&
    cachedStaticSceneScaleX === scaleX &&
    cachedStaticSceneScaleY === scaleY
  ) {
    return cachedStaticScene;
  }
  if (typeof document === "undefined") {
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const staticContext = canvas.getContext("2d");
  if (!staticContext) {
    return null;
  }

  staticContext.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  drawStaticElevatorScene(staticContext, level);

  cachedStaticScene = { canvas, width: canvasWidth, height: canvasHeight, worldWidth };
  cachedStaticSceneLevel = level;
  cachedStaticSceneScaleX = scaleX;
  cachedStaticSceneScaleY = scaleY;
  return cachedStaticScene;
}

export function clearElevatorSceneCache() {
  cachedStaticScene = null;
  cachedStaticSceneLevel = null;
  cachedStaticSceneScaleX = 0;
  cachedStaticSceneScaleY = 0;
}

export function drawElevatorScene(context, cameraX = 0, level = null) {
  drawBackground(context, cameraX);
  if (THEMED_LEVELS.has(level?.theme)) {
    context.save();
    context.fillStyle = level.theme === "crystal"
      ? "rgb(92 75 140 / 12%)"
      : level.theme === "sky"
        ? "rgb(155 205 220 / 10%)"
        : level.theme === "final"
          ? "rgb(112 82 145 / 16%)"
          : "rgb(30 35 32 / 12%)";
    context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    context.restore();
  }

  const staticScene = getStaticScene(context, level);
  if (staticScene) {
    context.save();
    context.translate(-cameraX, 0);
    context.drawImage(
      staticScene.canvas,
      0,
      0,
      staticScene.worldWidth,
      LOGICAL_HEIGHT,
    );
    context.restore();
    return;
  }

  context.save();
  context.translate(-cameraX, 0);
  drawStaticElevatorScene(context, level);
  context.restore();
}

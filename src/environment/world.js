import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "../config.js";

export const GROUND_SURFACE = Object.freeze({
  x: 0,
  y: 472,
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT - 472,
  type: "ground",
});

export const PLATFORM_LAYOUT = Object.freeze([
  { x: 48, y: 390, width: 150, height: 16, type: "wood" },
  { x: 238, y: 330, width: 130, height: 16, type: "stone" },
  { x: 408, y: 390, width: 160, height: 16, type: "wood" },
  { x: 574, y: 330, width: 140, height: 16, type: "stone" },
  { x: 762, y: 390, width: 150, height: 16, type: "wood" },
  { x: 0, y: 293, width: 292, height: 16, type: "steel" },
  { x: 286, y: 348, width: 394, height: 16, type: "steel" },
  { x: 668, y: 301, width: 292, height: 16, type: "steel" },
]);

export function getSolidSurfaces() {
  return [GROUND_SURFACE, ...PLATFORM_LAYOUT];
}

function drawCloud(context, x, y, scale) {
  context.save();
  context.fillStyle = "rgb(231 224 201 / 28%)";
  context.beginPath();
  context.arc(x, y, 18 * scale, 0, Math.PI * 2);
  context.arc(x + 22 * scale, y - 7 * scale, 24 * scale, 0, Math.PI * 2);
  context.arc(x + 48 * scale, y, 19 * scale, 0, Math.PI * 2);
  context.rect(x - 5 * scale, y, 58 * scale, 16 * scale);
  context.fill();
  context.restore();
}

function drawPine(context, x, groundY, scale) {
  context.save();
  context.fillStyle = "#302f24";
  context.fillRect(x - 4 * scale, groundY - 38 * scale, 8 * scale, 38 * scale);
  context.fillStyle = "#303f32";
  for (let index = 0; index < 3; index += 1) {
    const top = groundY - (70 - index * 15) * scale;
    const radius = (30 - index * 4) * scale;
    context.beginPath();
    context.moveTo(x, top);
    context.lineTo(x - radius, groundY - (28 - index * 4) * scale);
    context.lineTo(x + radius, groundY - (28 - index * 4) * scale);
    context.closePath();
    context.fill();
  }
  context.restore();
}

export function drawBackground(context) {
  const sky = context.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, "#3b4a46");
  sky.addColorStop(0.55, "#6b7465");
  sky.addColorStop(1, "#9a9476");
  context.fillStyle = sky;
  context.fillRect(0, 0, LOGICAL_WIDTH, 330);

  drawCloud(context, 92, 68, 0.8);
  drawCloud(context, 356, 52, 1.05);
  drawCloud(context, 790, 82, 0.72);

  context.fillStyle = "#606450";
  context.beginPath();
  context.moveTo(0, 280);
  context.lineTo(118, 188);
  context.lineTo(205, 280);
  context.lineTo(330, 170);
  context.lineTo(470, 280);
  context.lineTo(606, 190);
  context.lineTo(720, 280);
  context.lineTo(860, 176);
  context.lineTo(960, 280);
  context.closePath();
  context.fill();

  context.fillStyle = "#4d5947";
  context.beginPath();
  context.moveTo(0, 330);
  context.quadraticCurveTo(180, 236, 330, 330);
  context.quadraticCurveTo(520, 245, 700, 330);
  context.quadraticCurveTo(850, 250, 960, 330);
  context.closePath();
  context.fill();

  drawPine(context, 24, 320, 0.75);
  drawPine(context, 118, 326, 0.58);
  drawPine(context, 858, 326, 0.65);
  drawPine(context, 924, 318, 0.82);
}

function drawStonePlatform(context, platform) {
  context.fillStyle = "#4e5148";
  context.fillRect(platform.x, platform.y, platform.width, platform.height);
  context.fillStyle = "#777968";
  context.fillRect(platform.x, platform.y, platform.width, 4);
  context.fillStyle = "#343731";
  context.fillRect(platform.x, platform.y + 11, platform.width, 5);

  context.strokeStyle = "rgb(218 206 169 / 36%)";
  context.lineWidth = 1;
  for (let x = platform.x + 18; x < platform.x + platform.width; x += 28) {
    context.beginPath();
    context.moveTo(x, platform.y + 4);
    context.lineTo(x - 8, platform.y + 11);
    context.stroke();
  }
}

function drawWoodPlatform(context, platform) {
  context.fillStyle = "#5d4832";
  context.fillRect(platform.x, platform.y, platform.width, platform.height);
  context.fillStyle = "#9a7a50";
  context.fillRect(platform.x, platform.y, platform.width, 4);
  context.fillStyle = "#382e22";
  context.fillRect(platform.x, platform.y + 12, platform.width, 4);

  context.strokeStyle = "rgb(228 190 130 / 38%)";
  context.lineWidth = 2;
  for (let x = platform.x + 24; x < platform.x + platform.width; x += 38) {
    context.beginPath();
    context.moveTo(x, platform.y + 4);
    context.lineTo(x - 5, platform.y + 12);
    context.stroke();
  }
}

function drawSteelPlatform(context, platform) {
  context.fillStyle = "rgb(12 14 13 / 43%)";
  context.fillRect(platform.x, platform.y + 13, platform.width, 15);
  context.fillStyle = "#4a4b44";
  context.fillRect(platform.x, platform.y, platform.width, 9);
  context.fillStyle = "#777363";
  context.fillRect(platform.x, platform.y, platform.width, 3);
  context.fillStyle = "#272a26";
  context.fillRect(platform.x, platform.y + 9, platform.width, 5);
}

export function drawPlatforms(context) {
  for (const platform of PLATFORM_LAYOUT) {
    if (platform.type === "wood") {
      drawWoodPlatform(context, platform);
    } else if (platform.type === "stone") {
      drawStonePlatform(context, platform);
    } else {
      drawSteelPlatform(context, platform);
    }
  }
}

export function drawGround(context) {
  context.fillStyle = "#4a3b2b";
  context.fillRect(0, GROUND_SURFACE.y, GROUND_SURFACE.width, GROUND_SURFACE.height);

  context.fillStyle = "#3f5940";
  context.fillRect(0, GROUND_SURFACE.y - 8, GROUND_SURFACE.width, 11);
  context.fillStyle = "#6c8151";
  context.fillRect(0, GROUND_SURFACE.y - 8, GROUND_SURFACE.width, 4);

  context.fillStyle = "#283628";
  for (let x = 8; x < LOGICAL_WIDTH; x += 22) {
    context.beginPath();
    context.moveTo(x, GROUND_SURFACE.y - 7);
    context.lineTo(x + 4, GROUND_SURFACE.y - 15);
    context.lineTo(x + 7, GROUND_SURFACE.y - 7);
    context.closePath();
    context.fill();
  }

  context.fillStyle = "#30291f";
  for (let y = GROUND_SURFACE.y + 18; y < LOGICAL_HEIGHT; y += 24) {
    for (let x = (y % 48) - 10; x < LOGICAL_WIDTH; x += 48) {
      context.fillRect(x, y, 6, 3);
    }
  }

  context.fillStyle = "#758052";
  context.fillRect(82, GROUND_SURFACE.y - 13, 3, 13);
  context.fillRect(78, GROUND_SURFACE.y - 16, 8, 3);
  context.fillRect(850, GROUND_SURFACE.y - 12, 3, 12);
  context.fillRect(846, GROUND_SURFACE.y - 15, 9, 3);
}

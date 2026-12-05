import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "../config.js";

function drawBeam(context) {
  context.save();
  context.globalCompositeOperation = "screen";

  const beam = context.createLinearGradient(650, 45, 445, 440);
  beam.addColorStop(0, "rgb(255 218 143 / 32%)");
  beam.addColorStop(0.55, "rgb(239 177 83 / 12%)");
  beam.addColorStop(1, "rgb(239 177 83 / 0%)");
  context.fillStyle = beam;
  context.beginPath();
  context.moveTo(615, 55);
  context.lineTo(710, 55);
  context.lineTo(530, 430);
  context.lineTo(355, 430);
  context.closePath();
  context.fill();

  context.fillStyle = "rgb(255 220 153 / 58%)";
  context.fillRect(617, 54, 91, 8);
  context.restore();
}

function drawSilos(context) {
  const silos = [
    { x: 65, y: 145, width: 210, height: 326, color: "#51402e" },
    { x: 289, y: 204, width: 150, height: 267, color: "#62503a" },
    { x: 742, y: 177, width: 167, height: 294, color: "#493b2c" },
  ];

  for (const silo of silos) {
    const { x, y, width, height, color } = silo;
    context.fillStyle = "#272821";
    context.beginPath();
    context.moveTo(x - 9, y + 34);
    context.lineTo(x + width / 2, y);
    context.lineTo(x + width + 9, y + 34);
    context.closePath();
    context.fill();

    const wall = context.createLinearGradient(x, y, x + width, y);
    wall.addColorStop(0, "#252720");
    wall.addColorStop(0.22, color);
    wall.addColorStop(0.78, color);
    wall.addColorStop(1, "#292a23");
    context.fillStyle = wall;
    context.fillRect(x, y + 34, width, height - 34);

    context.fillStyle = "rgb(18 19 16 / 55%)";
    context.fillRect(x + 18, y + 45, 8, height - 64);
    context.fillRect(x + width - 27, y + 45, 8, height - 64);

    context.strokeStyle = "rgb(205 171 116 / 17%)";
    context.lineWidth = 2;
    for (let bandY = y + 75; bandY < y + height - 10; bandY += 54) {
      context.beginPath();
      context.moveTo(x + 3, bandY);
      context.lineTo(x + width - 3, bandY);
      context.stroke();
    }
  }
}

function drawStructure(context) {
  context.fillStyle = "#20221d";
  context.fillRect(0, 0, LOGICAL_WIDTH, 105);

  context.fillStyle = "#34352d";
  context.fillRect(0, 98, LOGICAL_WIDTH, 12);
  context.fillStyle = "#171814";
  context.fillRect(0, 110, LOGICAL_WIDTH, 14);

  context.fillStyle = "#403b30";
  context.fillRect(0, 462, LOGICAL_WIDTH, 78);
  context.fillStyle = "#25251f";
  context.fillRect(0, 462, LOGICAL_WIDTH, 8);
  context.fillStyle = "rgb(197 156 90 / 20%)";
  context.fillRect(0, 472, LOGICAL_WIDTH, 2);

  context.fillStyle = "#4c483b";
  context.fillRect(0, 318, LOGICAL_WIDTH, 7);
  context.fillRect(0, 336, LOGICAL_WIDTH, 3);
  context.fillRect(0, 318, 7, 37);
  context.fillRect(953, 318, 7, 37);

  context.fillStyle = "#282923";
  context.fillRect(0, 371, LOGICAL_WIDTH, 5);
  context.fillRect(118, 371, 5, 92);
  context.fillRect(832, 371, 5, 92);

  context.strokeStyle = "#625b48";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(40, 100);
  context.lineTo(40, 450);
  context.moveTo(920, 100);
  context.lineTo(920, 450);
  context.stroke();

  context.strokeStyle = "rgb(207 178 127 / 35%)";
  context.lineWidth = 1;
  for (let y = 130; y < 440; y += 24) {
    context.beginPath();
    context.moveTo(33, y);
    context.lineTo(47, y);
    context.moveTo(913, y);
    context.lineTo(927, y);
    context.stroke();
  }
}

function drawAuger(context) {
  context.save();
  context.translate(482, 407);

  context.fillStyle = "#292a24";
  context.fillRect(-94, -12, 188, 24);
  context.strokeStyle = "#84704d";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(-82, 0);
  context.lineTo(82, 0);
  context.stroke();

  context.strokeStyle = "rgb(227 172 83 / 72%)";
  context.lineWidth = 2;
  for (let x = -70; x <= 70; x += 24) {
    context.beginPath();
    context.moveTo(x, -8);
    context.lineTo(x + 12, 8);
    context.stroke();
  }

  context.fillStyle = "#1a1b17";
  context.beginPath();
  context.moveTo(-58, -37);
  context.lineTo(58, -37);
  context.lineTo(39, -12);
  context.lineTo(-39, -12);
  context.closePath();
  context.fill();

  context.restore();
}

function drawAmbientDetails(context) {
  context.fillStyle = "rgb(230 173 77 / 50%)";
  for (const [x, y] of [[81, 132], [875, 145], [225, 294], [766, 283]]) {
    context.fillRect(x, y, 4, 4);
  }

  context.strokeStyle = "rgb(189 153 94 / 27%)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 182);
  context.lineTo(66, 182);
  context.moveTo(891, 198);
  context.lineTo(960, 198);
  context.moveTo(275, 160);
  context.lineTo(275, 242);
  context.moveTo(735, 145);
  context.lineTo(735, 248);
  context.stroke();

  const vignette = context.createRadialGradient(490, 260, 100, 490, 260, 620);
  vignette.addColorStop(0, "rgb(0 0 0 / 0%)");
  vignette.addColorStop(1, "rgb(0 0 0 / 44%)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
}

export function drawElevatorScene(context) {
  const background = context.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  background.addColorStop(0, "#171a17");
  background.addColorStop(0.64, "#343126");
  background.addColorStop(1, "#4a3e2d");
  context.fillStyle = background;
  context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  drawSilos(context);
  drawBeam(context);
  drawStructure(context);
  drawAuger(context);
  drawAmbientDetails(context);
}

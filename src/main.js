import { initializeGame } from "./core/game.js";

const canvas = document.querySelector("#game-canvas");
const screenContainer = document.querySelector("#screen-ui");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas element was not found.");
}

if (!(screenContainer instanceof HTMLElement)) {
  throw new Error("The game screen container was not found.");
}

initializeGame({ canvas, screenContainer });

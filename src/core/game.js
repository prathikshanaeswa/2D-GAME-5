import { GAME_STATES } from "../config.js";
import { createGameState } from "./gameState.js";
import { initializeCanvas } from "../rendering/canvas.js";
import { drawElevatorScene } from "../rendering/scene.js";
import { drawGrid } from "../rendering/grid.js";
import { createScreens } from "../ui/screens.js";
import { createPlayer } from "../entities/player.js";
import { createCamera } from "./camera.js";

export function initializeGame({ canvas, screenContainer }) {
  const gameState = createGameState();
  const player = createPlayer();
  const camera = createCamera();
  const drawGameScene = (context) => {
    drawElevatorScene(context, camera.x);
    if (gameState.get() === GAME_STATES.PLAYING) {
      context.save();
      context.translate(-camera.x, 0);
      player.draw(context);
      context.restore();
    }
    drawGrid(context, camera.x);
  };
  const canvasRenderer = initializeCanvas(canvas, drawGameScene);
  const screens = createScreens(screenContainer, {
    onStart: () => gameState.transition(GAME_STATES.PLAYING),
    onReturnToTitle: () => gameState.transition(GAME_STATES.TITLE),
  });
  const unsubscribe = gameState.subscribe((state) => {
    if (state === GAME_STATES.TITLE) {
      player.reset();
      camera.reset();
    }
    screens.render(state);
    canvasRenderer.redraw();
  });

  screens.render(gameState.get());

  window.addEventListener("keydown", player.handleKeyDown);
  window.addEventListener("keyup", player.handleKeyUp);
  window.addEventListener("blur", player.clearKeys);

  let previousTimestamp = null;
  let animationFrameId = null;

  function animationLoop(timestamp) {
    if (previousTimestamp === null) {
      previousTimestamp = timestamp;
    }

    const deltaSeconds = (timestamp - previousTimestamp) / 1000;
    previousTimestamp = timestamp;

    if (gameState.get() === GAME_STATES.PLAYING) {
      player.update(deltaSeconds);
      camera.follow(player.state, deltaSeconds);
    }

    canvasRenderer.redraw();
    animationFrameId = window.requestAnimationFrame(animationLoop);
  }

  animationFrameId = window.requestAnimationFrame(animationLoop);

  return {
    destroy() {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener("keydown", player.handleKeyDown);
      window.removeEventListener("keyup", player.handleKeyUp);
      window.removeEventListener("blur", player.clearKeys);
      unsubscribe();
      canvasRenderer.destroy();
    },
  };
}

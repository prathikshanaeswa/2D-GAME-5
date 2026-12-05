import { GAME_STATES } from "../config.js";
import { createGameState } from "./gameState.js";
import { initializeCanvas } from "../rendering/canvas.js";
import { drawElevatorScene } from "../rendering/scene.js";
import { drawGrid } from "../rendering/grid.js";
import { createScreens } from "../ui/screens.js";

function drawGameScene(context) {
  drawElevatorScene(context);
  drawGrid(context);
}

export function initializeGame({ canvas, screenContainer }) {
  const gameState = createGameState();
  const canvasRenderer = initializeCanvas(canvas, drawGameScene);
  const screens = createScreens(screenContainer, {
    onStart: () => gameState.transition(GAME_STATES.PLAYING),
    onReturnToTitle: () => gameState.transition(GAME_STATES.TITLE),
  });
  const unsubscribe = gameState.subscribe((state) => {
    screens.render(state);
    canvasRenderer.redraw();
  });

  screens.render(gameState.get());

  return {
    destroy() {
      unsubscribe();
      canvasRenderer.destroy();
    },
  };
}

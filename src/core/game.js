import { GAME_STATES } from "../config.js";
import { createGameState } from "./gameState.js";
import { initializeCanvas } from "../rendering/canvas.js";
import { drawElevatorScene } from "../rendering/scene.js";
import { drawGrid } from "../rendering/grid.js";
import { createScreens } from "../ui/screens.js";
import { createPlayer } from "../entities/player.js";
import { createCamera } from "./camera.js";
import { createScoreManager } from "./score.js";
import { createCollectibleSystem } from "../entities/collectibles.js";
import { createEnemySystem } from "../entities/enemies.js";

export function initializeGame({ canvas, screenContainer }) {
  const gameState = createGameState();
  const player = createPlayer();
  const camera = createCamera();
  const scoreManager = createScoreManager();
  const collectibles = createCollectibleSystem(scoreManager);
  const enemies = createEnemySystem();
  let elapsedSeconds = 0;
  const drawGameScene = (context) => {
    drawElevatorScene(context, camera.x);
    if (gameState.get() === GAME_STATES.PLAYING) {
      context.save();
      context.translate(-camera.x, 0);
      collectibles.draw(context, elapsedSeconds);
      enemies.draw(context);
      player.draw(context);
      context.restore();

      const score = scoreManager.state;
      context.save();
      context.fillStyle = "rgb(20 24 21 / 88%)";
      context.fillRect(18, 18, 230, 62);
      context.strokeStyle = "rgb(230 173 77 / 70%)";
      context.lineWidth = 1;
      context.strokeRect(18.5, 18.5, 229, 61);
      context.fillStyle = "#f0eadc";
      context.font = "700 16px Segoe UI, sans-serif";
      context.fillText(`SCORE  ${score.score}`, 32, 43);
      context.fillStyle = "#f2c35b";
      context.fillText(`COINS  ${score.coins}`, 32, 65);
      context.fillStyle = "#67aebd";
      context.fillText(`GEMS  ${score.gems}`, 142, 65);
      context.fillStyle = "#d88b72";
      context.fillText(`HEALTH  ${player.state.health}`, 142, 43);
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
      scoreManager.reset();
      collectibles.reset();
      enemies.reset();
      elapsedSeconds = 0;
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
      elapsedSeconds += deltaSeconds;
      collectibles.update(deltaSeconds, player.state, elapsedSeconds);
      enemies.update(deltaSeconds);

      const enemy = enemies.checkPlayerCollision(player.state);
      if (enemy && player.takeDamage(enemy.x + enemy.width / 2)) {
        if (player.state.health === 0) {
          player.clearKeys();
          gameState.transition(GAME_STATES.GAME_OVER);
        }
      }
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

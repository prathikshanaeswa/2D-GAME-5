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
import { createLevelManager } from "./levelManager.js";
import { createProgressManager } from "./progressManager.js";
import { createAudioManager } from "./audioManager.js";

export function initializeGame({ canvas, screenContainer }) {
  const gameState = createGameState();
  const audioManager = createAudioManager();
  let previousHealth = 3;
  const player = createPlayer({
    onJump: () => audioManager.playEffect("jump"),
    onDamage: () => audioManager.playEffect("damage"),
    onAttack: () => audioManager.playEffect("playerAttack"),
  });
  const camera = createCamera();
  const scoreManager = createScoreManager();
  const collectibles = createCollectibleSystem(scoreManager, (type) => {
    audioManager.playEffect(type === "bonus" ? "bonus" : type === "gem" ? "gem" : "coin");
  });
  function damagePlayer(sourceX) {
    if (!player.takeDamage(sourceX)) {
      return;
    }

    audioManager.playEffect("enemyCollision");
    if (player.state.health === 0) {
      player.clearKeys();
      gameState.transition(GAME_STATES.GAME_OVER);
    }
  }

  const enemies = createEnemySystem({
    onAttack: (enemy) => damagePlayer(enemy.x + enemy.width / 2),
    onHit: () => audioManager.playEffect("enemyHit"),
    onDeath: () => audioManager.playEffect("enemyDefeated"),
  });
  const levelManager = createLevelManager();
  const progressManager = createProgressManager();
  let levelStartScore = { score: 0, coins: 0, gems: 0 };
  let elapsedSeconds = 0;

  function configureCurrentLevel({ resetProgress = false } = {}) {
    const level = levelManager.currentLevel;
    player.configureLevel(level);
    camera.configureWorld(level.worldWidth);
    collectibles.configureLevel(level);
    enemies.configureLevel(level);
    elapsedSeconds = 0;
    if (resetProgress) {
      scoreManager.restore(levelStartScore);
    }
  }

  function startCampaign() {
    levelManager.loadLevel(0);
    scoreManager.reset();
    levelStartScore = { score: 0, coins: 0, gems: 0 };
    configureCurrentLevel();
    gameState.transition(GAME_STATES.PLAYING);
  }

  function continueCampaign() {
    audioManager.playEffect("levelSelect");
    const nextLevelId = progressManager.state.highestUnlockedLevel;
    levelManager.loadLevel(nextLevelId - 1);
    scoreManager.reset();
    levelStartScore = { score: 0, coins: 0, gems: 0 };
    configureCurrentLevel();
    gameState.transition(GAME_STATES.PLAYING);
  }

  function selectLevel(levelId) {
    if (!progressManager.isLevelUnlocked(levelId)) {
      return;
    }
    audioManager.playEffect("levelSelect");
    levelManager.loadLevel(levelId - 1);
    scoreManager.reset();
    levelStartScore = { score: 0, coins: 0, gems: 0 };
    configureCurrentLevel();
    gameState.transition(GAME_STATES.PLAYING);
  }

  function resetProgress() {
    if (!window.confirm("Reset all level progress and saved best scores?")) {
      return false;
    }
    progressManager.reset();
    levelManager.returnToTitle();
    scoreManager.reset();
    camera.reset();
    configureCurrentLevel();
    gameState.transition(GAME_STATES.LEVEL_SELECT);
    return true;
  }

  function completeCurrentLevel() {
    const level = levelManager.currentLevel;
    progressManager.completeLevel(level.id, scoreManager.state.score);
  }

  function loadNextLevel() {
    levelStartScore = scoreManager.state;
    const level = levelManager.nextLevel();
    if (!level) {
      gameState.transition(GAME_STATES.VICTORY);
      return;
    }
    configureCurrentLevel();
    gameState.transition(GAME_STATES.PLAYING);
  }

  function restartCurrentLevel() {
    configureCurrentLevel({ resetProgress: true });
    gameState.transition(GAME_STATES.PLAYING);
  }

  function goalOverlapsPlayer(playerState, goal) {
    return (
      playerState.x < goal.x + goal.width &&
      playerState.x + playerState.width > goal.x &&
      playerState.y < goal.y + goal.height &&
      playerState.y + playerState.height > goal.y
    );
  }

  function drawGoal(context, level) {
    context.save();
    context.translate(level.goal.x, level.goal.y);
    context.fillStyle = "rgb(15 18 16 / 65%)";
    context.fillRect(-7, level.goal.height - 5, level.goal.width + 14, 5);
    context.fillStyle = "#dcb15c";
    context.fillRect(8, 0, level.goal.width - 16, level.goal.height);
    context.fillStyle = "#6f9d73";
    context.beginPath();
    context.moveTo(level.goal.width / 2 - 10, 10);
    context.lineTo(level.goal.width / 2 + 18, 22);
    context.lineTo(level.goal.width / 2 - 10, 34);
    context.closePath();
    context.fill();
    context.restore();
  }

  const drawGameScene = (context) => {
    drawElevatorScene(context, camera.x, levelManager.currentLevel);
    if (gameState.get() === GAME_STATES.PLAYING) {
      context.save();
      context.translate(-camera.x, 0);
      collectibles.draw(context, elapsedSeconds);
      enemies.draw(context);
      drawGoal(context, levelManager.currentLevel);
      player.draw(context);
      context.restore();

      const score = scoreManager.state;
      context.save();
      context.fillStyle = "rgb(20 24 21 / 88%)";
      context.fillRect(18, 18, 230, 78);
      context.strokeStyle = "rgb(230 173 77 / 70%)";
      context.lineWidth = 1;
      context.strokeRect(18.5, 18.5, 229, 77);
      context.fillStyle = "#f0eadc";
      context.font = "700 16px Segoe UI, sans-serif";
      context.fillText(`SCORE  ${score.score}`, 32, 43);
      context.fillStyle = "#f2c35b";
      context.fillText(`COINS  ${score.coins}`, 32, 65);
      context.fillStyle = "#67aebd";
      context.fillText(`GEMS  ${score.gems}`, 142, 65);
      context.fillStyle = "#d88b72";
      context.fillText(`HEALTH  ${player.state.health}`, 142, 43);
      context.fillStyle = "#e4d7bd";
      context.fillText(`LEVEL  ${levelManager.currentLevel.id}/${levelManager.count}`, 32, 85);
      context.restore();
    }
    drawGrid(context, camera.x);
  };
  const canvasRenderer = initializeCanvas(canvas, drawGameScene);
  const screens = createScreens(screenContainer, {
    onStart: startCampaign,
    onContinue: continueCampaign,
    onSelectLevel: selectLevel,
    onOpenLevelSelect: () => {
      audioManager.playEffect("levelSelect");
      gameState.transition(GAME_STATES.LEVEL_SELECT);
    },
    onReturnToTitle: () => gameState.transition(GAME_STATES.TITLE),
    onNextLevel: loadNextLevel,
    onRestartLevel: restartCurrentLevel,
    onResetProgress: resetProgress,
    onOpenAudioSettings: () => gameState.transition(GAME_STATES.AUDIO_SETTINGS),
    onSetAudioPreferences: (preferences) => audioManager.setPreferences(preferences),
    getAudioPreferences: () => audioManager.state,
    getCurrentLevel: () => levelManager.currentLevel,
    getProgress: () => progressManager.state,
    hasSavedProgress: () => progressManager.hasSavedProgress(),
  });
  const unsubscribe = gameState.subscribe((state) => {
    if (state === GAME_STATES.GAME_OVER) {
      audioManager.stopMusic();
      audioManager.playEffect("gameOver");
    } else if (state === GAME_STATES.LEVEL_COMPLETE) {
      audioManager.playEffect("levelComplete");
    } else if (state === GAME_STATES.VICTORY) {
      audioManager.stopMusic();
      audioManager.playEffect("levelComplete");
    } else if (state === GAME_STATES.PLAYING) {
      audioManager.startMusic();
    }
    if (state === GAME_STATES.TITLE) {
      player.reset();
      camera.reset();
      scoreManager.reset();
      collectibles.reset();
      enemies.reset();
      elapsedSeconds = 0;
      levelManager.returnToTitle();
      configureCurrentLevel();
    }
    screens.render(state);
    canvasRenderer.redraw();
  });

  screens.render(gameState.get());

  window.addEventListener("keydown", player.handleKeyDown);
  window.addEventListener("keyup", player.handleKeyUp);
  window.addEventListener("blur", player.clearKeys);
  window.addEventListener("pointerdown", () => audioManager.initialize(), { once: true });
  window.addEventListener("keydown", () => audioManager.initialize(), { once: true });
  window.addEventListener("click", (event) => {
    if (event.target instanceof HTMLButtonElement) {
      audioManager.playEffect("button");
    }
  }, true);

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
      enemies.update(deltaSeconds, player.state);

      const enemy = enemies.checkPlayerCollision(player.state);
      if (enemy) {
        damagePlayer(enemy.x + enemy.width / 2);
      }

      if (
        gameState.get() === GAME_STATES.PLAYING &&
        goalOverlapsPlayer(player.state, levelManager.currentLevel.goal)
      ) {
        player.clearKeys();
        completeCurrentLevel();
        if (levelManager.isFinalLevel) {
          gameState.transition(GAME_STATES.VICTORY);
        } else {
          gameState.transition(GAME_STATES.LEVEL_COMPLETE);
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
      audioManager.cleanup();
      unsubscribe();
      canvasRenderer.destroy();
    },
  };
}

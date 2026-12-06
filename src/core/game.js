import { GAME_STATES, LOGICAL_WIDTH } from "../config.js";
import { createGameState } from "./gameState.js";
import { initializeCanvas } from "../rendering/canvas.js";
import {
  clearElevatorSceneCache,
  drawElevatorScene,
} from "../rendering/scene.js";
import { drawGrid } from "../rendering/grid.js";
import { createScreens } from "../ui/screens.js";
import { createPlayer } from "../entities/player.js";
import { createCamera } from "./camera.js";
import { createScoreManager } from "./score.js";
import { createCollectibleSystem } from "../entities/collectibles.js";
import { createEnemySystem } from "../entities/enemies.js";
import { createHazardSystem } from "../entities/hazards.js";
import { createBossSystem } from "../entities/boss.js";
import { createLevelManager } from "./levelManager.js";
import { createProgressManager } from "./progressManager.js";
import { createRewardManager } from "./rewardManager.js";
import { createAudioManager } from "./audioManager.js";
import { createAbilityManager } from "./abilityManager.js";
import { createPowerUpSystem } from "../entities/powerUps.js";
import { createMovingPlatformSystem } from "../entities/movingPlatforms.js";
import { createInteractiveEnvironment } from "../entities/interactiveEnvironment.js";
import { isVisibleInCamera } from "../rendering/visibility.js";

const FIXED_TIMESTEP = 1 / 60;
const FIXED_STEP_EPSILON = FIXED_TIMESTEP * 1e-9;
const MAX_FRAME_DELTA = FIXED_TIMESTEP * 5;

function isAnimatedGameState(state) {
  return state === GAME_STATES.PLAYING || state === GAME_STATES.BOSS_INTRO;
}

export function initializeGame({ canvas, screenContainer }) {
  const noticeHost = screenContainer.parentElement || document.body;
  const persistenceNotice = document.createElement("div");
  persistenceNotice.className = "persistence-notice";
  persistenceNotice.setAttribute("role", "status");
  persistenceNotice.setAttribute("aria-live", "polite");
  persistenceNotice.setAttribute("aria-atomic", "true");
  persistenceNotice.hidden = true;
  noticeHost.append(persistenceNotice);

  const persistenceNoticeQueue = [];
  let activePersistenceNotice = null;
  let persistenceNoticeTimer = null;
  function showNextPersistenceNotice() {
    const notice = persistenceNoticeQueue.shift();
    if (!notice) {
      return;
    }

    activePersistenceNotice = notice;
    persistenceNotice.className =
      `persistence-notice persistence-notice--${notice.type}`;
    persistenceNotice.textContent = notice.message;
    persistenceNotice.hidden = false;
    persistenceNoticeTimer = window.setTimeout(() => {
      persistenceNotice.hidden = true;
      persistenceNotice.textContent = "";
      activePersistenceNotice = null;
      persistenceNoticeTimer = null;
      showNextPersistenceNotice();
    }, notice.type === "success" ? 2400 : 7000);
  }
  function showPersistenceNotice(notice) {
    const normalizedNotice = {
      type: notice.type === "success" ? "success" : "warning",
      message: notice.message,
    };
    if (
      activePersistenceNotice?.message === normalizedNotice.message ||
      persistenceNoticeQueue.some(
        (queuedNotice) => queuedNotice.message === normalizedNotice.message,
      )
    ) {
      return;
    }
    persistenceNoticeQueue.push(normalizedNotice);
    if (!activePersistenceNotice) {
      showNextPersistenceNotice();
    }
  }

  const gameState = createGameState();
  const audioManager = createAudioManager(undefined, {
    onNotice: showPersistenceNotice,
  });
  let previousHealth = 3;
  const player = createPlayer({
    onJump: () => audioManager.playEffect("jump"),
    onLand: () => audioManager.playEffect("land"),
    onDamage: () => audioManager.playEffect("damage"),
    onAttack: () => audioManager.playEffect("playerAttack"),
  });
  const abilityManager = createAbilityManager(player);
  const powerUps = createPowerUpSystem(abilityManager, () => {
    audioManager.playEffect("powerUp");
  });
  const camera = createCamera();
  const scoreManager = createScoreManager();
  const progressManager = createProgressManager(undefined, {
    onNotice: showPersistenceNotice,
  });
  const rewardManager = createRewardManager(progressManager, scoreManager);
  const collectibles = createCollectibleSystem(scoreManager, (type) => {
    audioManager.playEffect(type === "bonus" ? "bonus" : type === "gem" ? "gem" : "coin");
  }, () => abilityManager.getScoreMultiplier());
  let bossRewardSummary = null;
  function damagePlayer(sourceX) {
    if (abilityManager.blockDamage()) {
      audioManager.playEffect("shieldBlock");
      return;
    }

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
    onHit: () => {
      player.registerAttackHit();
      audioManager.playEffect("enemyHit");
    },
    onDeath: () => audioManager.playEffect("enemyDefeated"),
  });
  const hazards = createHazardSystem({
    onWarning: () => audioManager.playEffect("hazardWarning"),
    onActivate: () => audioManager.playEffect("hazardActivate"),
  });
  const movingPlatforms = createMovingPlatformSystem();
  const interactiveEnvironment = createInteractiveEnvironment(movingPlatforms, {
    onSwitchChange: () => audioManager.playEffect("switch"),
    onDoorChange: (door) =>
      audioManager.playEffect(door.open ? "doorOpen" : "doorClose"),
    onElevatorActivate: () => audioManager.playEffect("elevator"),
    onCheckpoint: (checkpoint) => {
      player.setCheckpoint(checkpoint);
      audioManager.playEffect("checkpoint");
    },
  });
  const boss = createBossSystem({
    onAttack: (attacker, type, hitsPlayer) => {
      audioManager.playEffect(
        type === "ground-slam" ? "bossGroundSlam" : "bossGrainBurst",
      );
      if (hitsPlayer) {
        damagePlayer(attacker.x + attacker.width / 2);
      }
    },
    onHit: () => audioManager.playEffect("bossHit"),
    onDefeat: (defeatedBoss) => {
      player.setControlsEnabled(false);
      const reward = rewardManager.awardOnce(
        defeatedBoss.id,
        defeatedBoss.rewardPoints,
      );
      bossRewardSummary = {
        bossName: defeatedBoss.name,
        rewardPoints: defeatedBoss.rewardPoints,
        awarded: reward.awarded,
        totalRewardPoints: reward.totalRewardPoints,
      };
      audioManager.playEffect("bossDefeated");
    },
  });
  const levelManager = createLevelManager();
  let levelStartScore = { score: 0, coins: 0, gems: 0 };
  let elapsedSeconds = 0;
  const collisionSurfaces = [];
  const enemyEnvironment = {
    solidSurfaces: collisionSurfaces,
    hazards: [],
  };

  function configureCurrentLevel({
    resetProgress = false,
    checkpoint = null,
  } = {}) {
    const level = levelManager.currentLevel;
    abilityManager.clear();
    collisionSurfaces.length = 0;
    enemyEnvironment.hazards = [];
    player.configureLevel(level);
    player.setControlsEnabled(true);
    camera.configureWorld(level.worldWidth);
    movingPlatforms.configureLevel(level);
    interactiveEnvironment.configureLevel(level, {
      checkpointId: checkpoint?.id ?? null,
    });
    if (checkpoint) {
      player.setCheckpoint(checkpoint);
    }
    collectibles.configureLevel(level);
    powerUps.configureLevel(level);
    enemies.configureLevel(level);
    hazards.configureLevel(level);
    boss.configureLevel(level);
    bossRewardSummary = null;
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
    if (progressManager.state.campaignCompleted) {
      gameState.transition(GAME_STATES.VICTORY);
      return;
    }

    const savedProgress = progressManager.state;
    const nextLevelId = savedProgress.highestUnlockedLevel;
    levelManager.loadLevel(nextLevelId - 1);
    scoreManager.restore({
      score: savedProgress.campaignScore,
      coins: savedProgress.campaignCoins,
      gems: savedProgress.campaignGems,
    });
    levelStartScore = scoreManager.state;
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
    if (!window.confirm("Reset all level progress, best scores, and boss rewards?")) {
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
    const savedProgress = progressManager.state;
    const isCampaignAdvance =
      !savedProgress.campaignCompleted &&
      level.id === savedProgress.highestUnlockedLevel;
    const score = scoreManager.state;
    if (
      !progressManager.completeLevel(
        level.id,
        score.score,
        isCampaignAdvance ? score : null,
      )
    ) {
      throw new Error(`Level ${level.id} cannot be completed before it is unlocked.`);
    }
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

  function restartFromCheckpoint() {
    const checkpoint = interactiveEnvironment.state.checkpoint;
    if (!checkpoint) {
      return;
    }
    configureCurrentLevel({ resetProgress: true, checkpoint });
    player.respawnAtCheckpoint();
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

  function continueAfterBossReward() {
    gameState.transition(GAME_STATES.VICTORY);
  }

  function drawGoal(context, level, cameraX) {
    if (!isVisibleInCamera(level.goal, cameraX)) {
      return;
    }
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
    const state = gameState.get();
    const shouldDrawGameplay =
      state === GAME_STATES.PLAYING ||
      state === GAME_STATES.BOSS_INTRO ||
      state === GAME_STATES.BOSS_REWARD;
    if (shouldDrawGameplay) {
      context.save();
      context.translate(-camera.x, 0);
      movingPlatforms.draw(context, camera.x);
      interactiveEnvironment.draw(context, elapsedSeconds, camera.x);
      collectibles.draw(context, elapsedSeconds, camera.x);
      powerUps.draw(context, elapsedSeconds, camera.x);
      enemies.draw(context, camera.x);
      hazards.draw(context, camera.x);
      boss.draw(context, camera.x);
      drawGoal(context, levelManager.currentLevel, camera.x);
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
      const abilityState = abilityManager.state;
      if (abilityState.active.length > 0) {
        const panelX = LOGICAL_WIDTH - 236;
        const panelY = 6;
        const panelWidth = 228;
        const panelHeight = 18 + abilityState.active.length * 14;
        context.save();
        context.fillStyle = "rgb(20 24 21 / 90%)";
        context.fillRect(panelX, panelY, panelWidth, panelHeight);
        context.strokeStyle = "rgb(230 173 77 / 70%)";
        context.strokeRect(panelX + 0.5, panelY + 0.5, panelWidth - 1, panelHeight - 1);
        context.fillStyle = "#e4d7bd";
        context.font = "700 9px Segoe UI, sans-serif";
        context.textAlign = "left";
        context.textBaseline = "alphabetic";
        context.fillText("ACTIVE ABILITIES", panelX + 9, panelY + 12);
        abilityState.active.forEach((ability, index) => {
          const multiplier =
            ability.id === "score-multiplier" ? ` x${ability.multiplier}` : "";
          const shieldStatus =
            ability.id === "shield" ? " - DAMAGE BLOCKED" : "";
          context.fillStyle =
            ability.id === "shield" ? "#e5bd63" : "#f0eadc";
          context.fillText(
            `${ability.name}${multiplier}${shieldStatus}  ${Math.ceil(ability.remaining)}s`,
            panelX + 9,
            panelY + 27 + index * 14,
          );
        });
        context.restore();
      }

      const powerUpNotification = powerUps.state.notification;
      if (powerUpNotification) {
        const notificationAlpha = Math.min(1, powerUpNotification.remaining / 0.35);
        context.save();
        context.globalAlpha = notificationAlpha;
        context.fillStyle = "rgb(20 24 21 / 92%)";
        context.fillRect(LOGICAL_WIDTH / 2 - 150, 158, 300, 38);
        context.strokeStyle = powerUpNotification.color;
        context.lineWidth = 1.5;
        context.strokeRect(LOGICAL_WIDTH / 2 - 150.5, 158.5, 301, 37);
        context.fillStyle = "#f0eadc";
        context.font = "700 13px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(
          powerUpNotification.message,
          LOGICAL_WIDTH / 2,
          177,
        );
        context.restore();
      }
      if (abilityState.shieldBlockTime > 0) {
        context.save();
        context.globalAlpha = Math.min(1, abilityState.shieldBlockTime / 0.15);
        context.fillStyle = "#f2d27f";
        context.font = "700 11px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText("SHIELD BLOCKED DAMAGE", LOGICAL_WIDTH / 2, 214);
        context.restore();
      }
      const interactionPrompt = state === GAME_STATES.PLAYING
        ? interactiveEnvironment.getPrompt(player.state)
        : null;
      if (interactionPrompt) {
        context.save();
        context.fillStyle = "rgb(20 24 21 / 92%)";
        context.fillRect(LOGICAL_WIDTH / 2 - 170, LOGICAL_HEIGHT - 46, 340, 30);
        context.strokeStyle = "rgb(230 173 77 / 70%)";
        context.strokeRect(
          LOGICAL_WIDTH / 2 - 169.5,
          LOGICAL_HEIGHT - 45.5,
          339,
          29,
        );
        context.fillStyle = "#f0eadc";
        context.font = "700 11px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(interactionPrompt, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT - 31);
        context.restore();
      }
      if (state !== GAME_STATES.BOSS_REWARD) {
        boss.drawHealthBar(context);
      }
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
    onBossRewardContinue: continueAfterBossReward,
    onRestartAtCheckpoint: restartFromCheckpoint,
    onResetProgress: resetProgress,
    onOpenAudioSettings: () => gameState.transition(GAME_STATES.AUDIO_SETTINGS),
    onSetAudioPreferences: (preferences) => audioManager.setPreferences(preferences),
    getAudioPreferences: () => audioManager.state,
    getCurrentLevel: () => levelManager.currentLevel,
    getBoss: () => boss.state,
    getBossRewardSummary: () => bossRewardSummary,
    getProgress: () => progressManager.state,
    hasSavedProgress: () => progressManager.hasSavedProgress(),
    hasCheckpoint: () => Boolean(interactiveEnvironment.state.checkpoint),
  });
  const unsubscribe = gameState.subscribe((state) => {
    if (state === GAME_STATES.GAME_OVER) {
      audioManager.stopMusic();
      audioManager.playEffect("gameOver");
    } else if (state === GAME_STATES.BOSS_INTRO) {
      audioManager.playEffect("bossIntro");
    } else if (state === GAME_STATES.BOSS_REWARD) {
      audioManager.stopMusic();
    } else if (state === GAME_STATES.LEVEL_COMPLETE) {
      audioManager.playEffect("levelComplete");
    } else if (state === GAME_STATES.VICTORY) {
      audioManager.stopMusic();
      audioManager.playEffect("levelComplete");
    } else if (state === GAME_STATES.PLAYING) {
      audioManager.startMusic();
    }
    if (state === GAME_STATES.TITLE) {
      abilityManager.clear();
      player.reset();
      camera.reset();
      scoreManager.reset();
      collectibles.reset();
      powerUps.reset();
      enemies.reset();
      hazards.reset();
      elapsedSeconds = 0;
      levelManager.returnToTitle();
      configureCurrentLevel();
    }
    screens.render(state);
    canvasRenderer.redraw();
    if (isAnimatedGameState(state)) {
      startAnimationLoop();
    } else {
      stopAnimationLoop();
    }
  });

  screens.render(gameState.get());

  function initializeAudio() {
    audioManager.initialize();
  }
  function handleButtonClick(event) {
    if (event.target instanceof HTMLButtonElement) {
      audioManager.playEffect("button");
    }
  }

  window.addEventListener("keydown", player.handleKeyDown);
  function handleInteractionKeyDown(event) {
    if (
      event.code !== "KeyE" ||
      event.repeat ||
      gameState.get() !== GAME_STATES.PLAYING
    ) {
      return;
    }
    event.preventDefault();
    interactiveEnvironment.interact(player.state);
  }
  window.addEventListener("keydown", handleInteractionKeyDown);
  window.addEventListener("keyup", player.handleKeyUp);
  window.addEventListener("blur", player.clearKeys);
  window.addEventListener("pointerdown", initializeAudio, { once: true });
  window.addEventListener("keydown", initializeAudio, { once: true });
  window.addEventListener("click", handleButtonClick, true);

  let previousTimestamp = null;
  let animationFrameId = null;
  let animationLoopActive = false;
  let updateAccumulator = 0;

  function updateGame(deltaSeconds) {
    const state = gameState.get();
    if (state === GAME_STATES.PLAYING) {
      abilityManager.update(deltaSeconds);
      movingPlatforms.update(deltaSeconds);

      collisionSurfaces.length = 0;
      for (const surface of movingPlatforms.surfaces) {
        collisionSurfaces.push(surface);
      }
      for (const surface of interactiveEnvironment.solidSurfaces) {
        collisionSurfaces.push(surface);
      }

      player.update(deltaSeconds, collisionSurfaces);
      camera.follow(player.state, deltaSeconds);
      elapsedSeconds += deltaSeconds;
      interactiveEnvironment.update(player.state);
      collectibles.update(deltaSeconds, player.state, elapsedSeconds);
      powerUps.update(deltaSeconds, player.state);
      hazards.update(deltaSeconds, player.state);
      enemyEnvironment.hazards = hazards.state;

      if (boss.beginIntroduction(player.state)) {
        player.setControlsEnabled(false);
        player.clearKeys();
        gameState.transition(GAME_STATES.BOSS_INTRO);
      }

      if (gameState.get() === GAME_STATES.PLAYING) {
        if (boss.state?.phase !== "defeated") {
          enemies.update(deltaSeconds, player.state, enemyEnvironment);
        }

        const bossDefeatAnimationComplete =
          gameState.get() === GAME_STATES.PLAYING &&
          boss.update(deltaSeconds, player.state);
        if (bossDefeatAnimationComplete) {
          player.clearKeys();
          completeCurrentLevel();
          gameState.transition(GAME_STATES.BOSS_REWARD);
        }

        if (gameState.get() === GAME_STATES.PLAYING && boss.state?.phase !== "defeated") {
          const enemy = enemies.checkPlayerCollision(player.state);
          if (enemy) {
            damagePlayer(enemy.x + enemy.width / 2);
          }

          const bossCollision = boss.checkPlayerCollision(player.state);
          if (bossCollision) {
            damagePlayer(bossCollision.x + bossCollision.width / 2);
          }

          for (const hazard of hazards.checkPlayerCollision(player.state)) {
            damagePlayer(hazard.x + hazard.width / 2);
          }
        }

        if (
          gameState.get() === GAME_STATES.PLAYING &&
          !boss.state &&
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
    } else if (state === GAME_STATES.BOSS_INTRO) {
      if (boss.updateIntroduction(deltaSeconds)) {
        player.setControlsEnabled(true);
        gameState.transition(GAME_STATES.PLAYING);
      }
    }
  }

  function animationLoop(timestamp) {
    animationFrameId = null;
    if (!animationLoopActive) {
      return;
    }

    if (previousTimestamp === null) {
      previousTimestamp = timestamp;
    }
    const elapsed = Math.max(0, (timestamp - previousTimestamp) / 1000);
    previousTimestamp = timestamp;
    updateAccumulator = Math.min(
      updateAccumulator + Math.min(elapsed, MAX_FRAME_DELTA),
      MAX_FRAME_DELTA,
    );

    const stateBeforeUpdate = gameState.get();
    let updateCount = 0;
    while (
      updateAccumulator + FIXED_STEP_EPSILON >= FIXED_TIMESTEP &&
      updateCount < 5 &&
      isAnimatedGameState(gameState.get())
    ) {
      updateGame(FIXED_TIMESTEP);
      updateAccumulator = Math.max(0, updateAccumulator - FIXED_TIMESTEP);
      updateCount += 1;
    }

    if (gameState.get() === stateBeforeUpdate) {
      canvasRenderer.redraw();
    }

    if (animationLoopActive && isAnimatedGameState(gameState.get())) {
      animationFrameId = window.requestAnimationFrame(animationLoop);
    } else {
      animationLoopActive = false;
      previousTimestamp = null;
      updateAccumulator = 0;
    }
  }

  function startAnimationLoop() {
    if (animationLoopActive) {
      return;
    }
    animationLoopActive = true;
    previousTimestamp = null;
    updateAccumulator = 0;
    animationFrameId = window.requestAnimationFrame(animationLoop);
  }

  function stopAnimationLoop() {
    animationLoopActive = false;
    previousTimestamp = null;
    updateAccumulator = 0;
    if (animationFrameId !== null) {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }

  return {
    destroy() {
      stopAnimationLoop();
      window.removeEventListener("keydown", player.handleKeyDown);
      window.removeEventListener("keydown", handleInteractionKeyDown);
      window.removeEventListener("keyup", player.handleKeyUp);
      window.removeEventListener("blur", player.clearKeys);
      window.removeEventListener("pointerdown", initializeAudio);
      window.removeEventListener("keydown", initializeAudio);
      window.removeEventListener("click", handleButtonClick, true);
      audioManager.cleanup();
      if (persistenceNoticeTimer !== null) {
        window.clearTimeout(persistenceNoticeTimer);
      }
      persistenceNoticeTimer = null;
      persistenceNoticeQueue.length = 0;
      activePersistenceNotice = null;
      persistenceNotice.textContent = "";
      persistenceNotice.hidden = true;
      persistenceNotice.remove();
      unsubscribe();
      canvasRenderer.destroy();
      clearElevatorSceneCache();
    },
  };
}

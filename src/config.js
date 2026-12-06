export const GAME_TITLE = "Silo-Chute Heliostat";

export const LOGICAL_WIDTH = 960;
export const LOGICAL_HEIGHT = 540;
export const WORLD_WIDTH = 1920;

export const GRID_CELL_SIZE = 30;
export const GRID_COLUMNS = LOGICAL_WIDTH / GRID_CELL_SIZE;
export const GRID_ROWS = LOGICAL_HEIGHT / GRID_CELL_SIZE;

export const GAME_STATES = Object.freeze({
  TITLE: "title",
  PLAYING: "playing",
  PAUSED: "paused",
  BOSS_INTRO: "boss-intro",
  BOSS_REWARD: "boss-reward",
  GAME_OVER: "game-over",
  LEVEL_COMPLETE: "level-complete",
  VICTORY: "victory",
  LEVEL_SELECT: "level-select",
  AUDIO_SETTINGS: "audio-settings",
  ABOUT: "about",
});

export const PLAYER_CONFIG = Object.freeze({
  width: 30,
  height: 54,
  acceleration: 1500,
  deceleration: 1900,
  maxRunSpeed: 210,
  gravity: 980,
  jumpSpeed: 430,
});

export const COLLECTIBLE_SCORES = Object.freeze({
  coin: 10,
  gem: 25,
  bonus: 50,
});

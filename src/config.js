export const GAME_TITLE = "Silo-Chute Heliostat";

export const LOGICAL_WIDTH = 960;
export const LOGICAL_HEIGHT = 540;

export const GRID_CELL_SIZE = 30;
export const GRID_COLUMNS = LOGICAL_WIDTH / GRID_CELL_SIZE;
export const GRID_ROWS = LOGICAL_HEIGHT / GRID_CELL_SIZE;

export const GAME_STATES = Object.freeze({
  TITLE: "title",
  PLAYING: "playing",
});

import {
  GRID_CELL_SIZE,
  GRID_COLUMNS,
  GRID_ROWS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
} from "../config.js";

export function gridToWorld(column, row) {
  if (!Number.isInteger(column) || !Number.isInteger(row)) {
    throw new TypeError("Grid coordinates must be integers.");
  }

  return {
    x: column * GRID_CELL_SIZE,
    y: row * GRID_CELL_SIZE,
  };
}

export function gridCellCenterToWorld(column, row) {
  const origin = gridToWorld(column, row);
  return {
    x: origin.x + GRID_CELL_SIZE / 2,
    y: origin.y + GRID_CELL_SIZE / 2,
  };
}

export function worldToGrid(point) {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new TypeError("World coordinates must have finite x and y values.");
  }

  return {
    column: Math.floor(point.x / GRID_CELL_SIZE),
    row: Math.floor(point.y / GRID_CELL_SIZE),
  };
}

export function drawGrid(context, cameraX = 0) {
  context.save();
  context.lineWidth = 1;
  context.beginPath();

  const firstColumn = Math.floor(cameraX / GRID_CELL_SIZE);
  const lastColumn = firstColumn + Math.ceil(LOGICAL_WIDTH / GRID_CELL_SIZE) + 1;
  for (let column = firstColumn; column <= lastColumn; column += 1) {
    const x = column * GRID_CELL_SIZE - cameraX;
    context.moveTo(x, 0);
    context.lineTo(x, LOGICAL_HEIGHT);
  }
  for (let row = 0; row <= GRID_ROWS; row += 1) {
    const y = row * GRID_CELL_SIZE;
    context.moveTo(0, y);
    context.lineTo(LOGICAL_WIDTH, y);
  }

  context.strokeStyle = "rgb(229 211 177 / 8%)";
  context.stroke();
  context.beginPath();

  for (let column = firstColumn; column <= lastColumn; column += 5) {
    const x = column * GRID_CELL_SIZE - cameraX;
    context.moveTo(x, 0);
    context.lineTo(x, LOGICAL_HEIGHT);
  }
  for (let row = 0; row <= GRID_ROWS; row += 5) {
    const y = row * GRID_CELL_SIZE;
    context.moveTo(0, y);
    context.lineTo(LOGICAL_WIDTH, y);
  }

  context.strokeStyle = "rgb(229 211 177 / 14%)";
  context.stroke();
  context.restore();
}

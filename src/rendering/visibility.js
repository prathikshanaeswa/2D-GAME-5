import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "../config.js";

export function isVisibleInCamera(bounds, cameraX = 0, margin = 48) {
  return isRectVisibleInCamera(
    bounds.x,
    bounds.y,
    bounds.width,
    bounds.height,
    cameraX,
    margin,
  );
}

export function isRectVisibleInCamera(
  x,
  y,
  width,
  height,
  cameraX = 0,
  margin = 48,
) {
  return (
    x + width >= cameraX - margin &&
    x <= cameraX + LOGICAL_WIDTH + margin &&
    y + height >= -margin &&
    y <= LOGICAL_HEIGHT + margin
  );
}

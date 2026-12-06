import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "../config.js";

function getCanvasBounds(canvas) {
  const bounds = canvas.getBoundingClientRect();

  if (bounds.width === 0 || bounds.height === 0) {
    throw new Error("Cannot map coordinates for a canvas with no visible size.");
  }

  return bounds;
}

function assertPoint(point) {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new TypeError("Canvas coordinate points must have finite x and y values.");
  }
}

export function worldToCanvasPixel(point, canvas) {
  assertPoint(point);
  return {
    x: (point.x / LOGICAL_WIDTH) * canvas.width,
    y: (point.y / LOGICAL_HEIGHT) * canvas.height,
  };
}

export function canvasPixelToWorld(point, canvas) {
  assertPoint(point);

  if (canvas.width === 0 || canvas.height === 0) {
    throw new Error("Cannot map coordinates for an uninitialized canvas.");
  }

  return {
    x: (point.x / canvas.width) * LOGICAL_WIDTH,
    y: (point.y / canvas.height) * LOGICAL_HEIGHT,
  };
}

export function worldToScreen(point, canvas) {
  assertPoint(point);
  const bounds = getCanvasBounds(canvas);

  return {
    x: bounds.left + (point.x / LOGICAL_WIDTH) * bounds.width,
    y: bounds.top + (point.y / LOGICAL_HEIGHT) * bounds.height,
  };
}

export function screenToWorld(point, canvas) {
  assertPoint(point);
  const bounds = getCanvasBounds(canvas);

  return {
    x: ((point.x - bounds.left) / bounds.width) * LOGICAL_WIDTH,
    y: ((point.y - bounds.top) / bounds.height) * LOGICAL_HEIGHT,
  };
}

export function initializeCanvas(canvas, drawScene) {
  const context = canvas.getContext("2d", { alpha: false });

  if (!context) {
    throw new Error("Unable to initialize the game canvas.");
  }

  function draw() {
    drawScene(context);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) {
      return;
    }

    const pixelRatio = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
    const pixelWidth = Math.max(1, Math.round(bounds.width * pixelRatio));
    const pixelHeight = Math.max(1, Math.round(bounds.height * pixelRatio));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    const scaleX = canvas.width / LOGICAL_WIDTH;
    const scaleY = canvas.height / LOGICAL_HEIGHT;
    context.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    drawScene(context);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener("resize", resize);
  resize();

  return {
    redraw: draw,
    destroy() {
      observer.disconnect();
      window.removeEventListener("resize", resize);
    },
  };
}

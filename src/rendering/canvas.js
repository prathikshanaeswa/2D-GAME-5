import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "../config.js";

export function initializeCanvas(canvas, drawScene) {
  const context = canvas.getContext("2d", { alpha: false });

  if (!context) {
    throw new Error("Unable to initialize the game canvas.");
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
    const pixelWidth = Math.max(1, Math.round(bounds.width * pixelRatio));
    const pixelHeight = Math.max(1, Math.round(bounds.height * pixelRatio));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    context.setTransform(
      canvas.width / LOGICAL_WIDTH,
      0,
      0,
      canvas.height / LOGICAL_HEIGHT,
      0,
      0,
    );
    drawScene(context);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener("resize", resize);
  resize();

  return {
    redraw: resize,
    destroy() {
      observer.disconnect();
      window.removeEventListener("resize", resize);
    },
  };
}

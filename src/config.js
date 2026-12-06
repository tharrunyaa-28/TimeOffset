export const GAME_CONFIG = Object.freeze({
  canvas: Object.freeze({
    width: 1280,
    height: 720,
  }),
  loop: Object.freeze({
    maxDeltaTime: 0.1,
  }),
  controls: Object.freeze({
    moveLeft: Object.freeze(["a", "ArrowLeft"]),
    moveRight: Object.freeze(["d", "ArrowRight"]),
    jump: Object.freeze(["w", "ArrowUp", " "]),
    interact: "e",
  }),
  colors: Object.freeze({
    background: "#111a27",
    grid: "rgba(151, 185, 197, 0.07)",
    accent: "#75e6dc",
    warm: "#ffb86b",
  }),
});

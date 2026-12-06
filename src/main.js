import { Game } from "./game.js";

const canvas = document.querySelector("#game-canvas");
const startButton = document.querySelector("#start-button");
const instructionsButton = document.querySelector("#instructions-button");
const instructionsScreen = document.querySelector("#instructions-screen");
const backButton = document.querySelector("#instructions-back-button");
const titleScreen = document.querySelector("#title-screen");
const status = document.querySelector("#screen-message");

if (
  !(canvas instanceof HTMLCanvasElement) ||
  !(startButton instanceof HTMLButtonElement) ||
  !(instructionsButton instanceof HTMLButtonElement) ||
  !(instructionsScreen instanceof HTMLElement) ||
  !(backButton instanceof HTMLButtonElement) ||
  !(titleScreen instanceof HTMLElement) ||
  !(status instanceof HTMLElement)
) {
  throw new Error("The Time Offset title screen is missing required elements.");
}

const game = new Game({
  canvas,
  startButton,
  instructionsButton,
  instructionsScreen,
  backButton,
  titleScreen,
  status,
});
game.initialize();

window.addEventListener("pagehide", () => game.destroy(), { once: true });

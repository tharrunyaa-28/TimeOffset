import { Game } from "./game.js";

const canvas = document.querySelector("#game-canvas");
const startButton = document.querySelector("#start-button");
const instructionsButton = document.querySelector("#instructions-button");
const instructionsScreen = document.querySelector("#instructions-screen");
const instructionsBackButton = document.querySelector("#instructions-back-button");
const titleScreen = document.querySelector("#title-screen");
const playingScreen = document.querySelector("#playing-screen");
const playingBackButton = document.querySelector("#playing-back-button");
const status = document.querySelector("#screen-message");

if (
  !(canvas instanceof HTMLCanvasElement) ||
  !(startButton instanceof HTMLButtonElement) ||
  !(instructionsButton instanceof HTMLButtonElement) ||
  !(instructionsScreen instanceof HTMLElement) ||
  !(instructionsBackButton instanceof HTMLButtonElement) ||
  !(titleScreen instanceof HTMLElement) ||
  !(playingScreen instanceof HTMLElement) ||
  !(playingBackButton instanceof HTMLButtonElement) ||
  !(status instanceof HTMLElement)
) {
  throw new Error("The Time Offset title screen is missing required elements.");
}

const game = new Game({
  canvas,
  startButton,
  instructionsButton,
  instructionsScreen,
  instructionsBackButton,
  titleScreen,
  playingScreen,
  playingBackButton,
  status,
});
game.initialize();

window.addEventListener("pagehide", () => game.destroy());
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    game.initialize();
  }
});

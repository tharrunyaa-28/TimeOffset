import { Game } from "./game.js";
import { GameHUD } from "./ui/game-hud.js";
import { TimeControlPanel } from "./ui/time-control-panel.js";

const canvas = document.querySelector("#game-canvas");
const levelStartButtons = Object.fromEntries(
  [...document.querySelectorAll("[data-level-start]")].map((button) => [
    button.dataset.levelStart,
    button,
  ]),
);
const freePlayButton = document.querySelector("#free-play-button");
const instructionsButton = document.querySelector("#instructions-button");
const instructionsScreen = document.querySelector("#instructions-screen");
const instructionsBackButton = document.querySelector("#instructions-back-button");
const tutorialPanel = document.querySelector("#tutorial-panel");
const tutorialStepLabel = document.querySelector("#tutorial-step-label");
const tutorialMessage = document.querySelector("#tutorial-message");
const levelCompleteScreen = document.querySelector("#level-complete-screen");
const levelCompleteRestartButton = document.querySelector("#level-complete-restart-button");
const levelCompleteNextButton = document.querySelector("#level-complete-next-button");
const levelCompleteTitleButton = document.querySelector("#level-complete-title-button");
const levelCompleteCopy = {
  label: document.querySelector("#level-complete-label"),
  title: document.querySelector("#level-complete-heading"),
  message: document.querySelector("#level-complete-message"),
};
const titleScreen = document.querySelector("#title-screen");
const playingScreen = document.querySelector("#playing-screen");
const playingSectorLabel = document.querySelector("#playing-sector-label");
const playingHeading = document.querySelector("#playing-heading");
const playingBackButton = document.querySelector("#playing-back-button");
const status = document.querySelector("#screen-message");
const levelSelectButton = document.querySelector("#level-select-button");
const levelSelectScreen = document.querySelector("#level-select-screen");
const levelSelectGrid = document.querySelector("#level-select-grid");
const levelSelectBackButton = document.querySelector("#level-select-back-button");
const pausedScreen = document.querySelector("#paused-screen");
const pausedResumeButton = document.querySelector("#paused-resume-button");
const pausedRestartButton = document.querySelector("#paused-restart-button");
const pausedTitleButton = document.querySelector("#paused-title-button");
const gameOverButton = document.querySelector("#game-over-button");
const gameOverScreen = document.querySelector("#game-over-screen");
const gameOverRetryButton = document.querySelector("#game-over-retry-button");
const gameOverTitleButton = document.querySelector("#game-over-title-button");
const gameCompleteScreen = document.querySelector("#game-complete-screen");
const gameCompleteReplayButton = document.querySelector("#game-complete-replay-button");
const gameCompleteTitleButton = document.querySelector("#game-complete-title-button");
const gameHUDElements = {
  root: document.querySelector("#game-hud"),
  levelName: document.querySelector("#hud-level-name"),
  timerLabel: document.querySelector("#hud-timer-label"),
  timerValue: document.querySelector("#hud-timer-value"),
  scoreValue: document.querySelector("#hud-score-value"),
  playerStatus: document.querySelector("#hud-player-status"),
  selectedObject: document.querySelector("#hud-selected-object"),
  selectedOffset: document.querySelector("#hud-selected-offset"),
  objectiveCount: document.querySelector("#hud-objective-count"),
  objectiveProgress: document.querySelector("#hud-objective-progress"),
  synchronizationStatus: document.querySelector("#hud-synchronization-status"),
  pauseStatus: document.querySelector("#hud-pause-status"),
  announcement: document.querySelector("#hud-announcement"),
  restartButton: document.querySelector("#hud-restart-button"),
  pauseButton: document.querySelector("#hud-pause-button"),
  muteButton: document.querySelector("#hud-mute-button"),
};
const timeControlPanelElements = {
  root: document.querySelector("#time-control-panel"),
  objectName: document.querySelector("#time-control-heading"),
  offset: document.querySelector("#time-control-offset"),
  offsetRange: document.querySelector("#time-control-range"),
  effectiveTime: document.querySelector("#time-control-effective-time"),
  timeState: document.querySelector("#time-control-state"),
  instructions: document.querySelector("#time-control-instructions"),
  announcement: document.querySelector("#time-control-announcement"),
};

if (
  !(canvas instanceof HTMLCanvasElement) ||
  Object.keys(levelStartButtons).length !== 5 ||
  Object.values(levelStartButtons).some(
    (button) => !(button instanceof HTMLButtonElement),
  ) ||
  !(freePlayButton instanceof HTMLButtonElement) ||
  !(instructionsButton instanceof HTMLButtonElement) ||
  !(instructionsScreen instanceof HTMLElement) ||
  !(instructionsBackButton instanceof HTMLButtonElement) ||
  !(tutorialPanel instanceof HTMLElement) ||
  !(tutorialStepLabel instanceof HTMLElement) ||
  !(tutorialMessage instanceof HTMLElement) ||
  !(levelCompleteScreen instanceof HTMLElement) ||
  !(levelCompleteRestartButton instanceof HTMLButtonElement) ||
  !(levelCompleteNextButton instanceof HTMLButtonElement) ||
  !(levelCompleteTitleButton instanceof HTMLButtonElement) ||
  Object.values(levelCompleteCopy).some((element) => !(element instanceof HTMLElement)) ||
  !(titleScreen instanceof HTMLElement) ||
  !(playingScreen instanceof HTMLElement) ||
  !(playingSectorLabel instanceof HTMLElement) ||
  !(playingHeading instanceof HTMLElement) ||
  !(playingBackButton instanceof HTMLButtonElement) ||
  !(status instanceof HTMLElement) ||
  !(levelSelectButton instanceof HTMLButtonElement) ||
  !(levelSelectScreen instanceof HTMLElement) ||
  !(levelSelectGrid instanceof HTMLElement) ||
  !(levelSelectBackButton instanceof HTMLButtonElement) ||
  !(pausedScreen instanceof HTMLElement) ||
  !(pausedResumeButton instanceof HTMLButtonElement) ||
  !(pausedRestartButton instanceof HTMLButtonElement) ||
  !(pausedTitleButton instanceof HTMLButtonElement) ||
  !(gameOverButton instanceof HTMLButtonElement) ||
  !(gameOverScreen instanceof HTMLElement) ||
  !(gameOverRetryButton instanceof HTMLButtonElement) ||
  !(gameOverTitleButton instanceof HTMLButtonElement) ||
  !(gameCompleteScreen instanceof HTMLElement) ||
  !(gameCompleteReplayButton instanceof HTMLButtonElement) ||
  !(gameCompleteTitleButton instanceof HTMLButtonElement) ||
  Object.entries(gameHUDElements).some(([name, element]) =>
    name.endsWith("Button")
      ? !(element instanceof HTMLButtonElement)
      : !(element instanceof HTMLElement),
  ) ||
  Object.values(timeControlPanelElements).some(
    (element) => !(element instanceof HTMLElement),
  )
) {
  throw new Error("The Time Offset title screen is missing required elements.");
}

const timeControlPanel = new TimeControlPanel(timeControlPanelElements);
const hud = new GameHUD(gameHUDElements);
const game = new Game({
  canvas,
  levelStartButtons,
  freePlayButton,
  instructionsButton,
  instructionsScreen,
  instructionsBackButton,
  tutorialPanel,
  tutorialStepLabel,
  tutorialMessage,
  levelCompleteScreen,
  levelCompleteRestartButton,
  levelCompleteNextButton,
  levelCompleteTitleButton,
  levelCompleteCopy,
  titleScreen,
  playingScreen,
  playingSectorLabel,
  playingHeading,
  playingBackButton,
  status,
  levelSelectButton,
  levelSelectScreen,
  levelSelectGrid,
  levelSelectBackButton,
  pausedScreen,
  pausedResumeButton,
  pausedRestartButton,
  pausedTitleButton,
  gameOverButton,
  gameOverScreen,
  gameOverRetryButton,
  gameOverTitleButton,
  gameCompleteScreen,
  gameCompleteReplayButton,
  gameCompleteTitleButton,
  timeControlPanel,
  hud,
  muteButton: gameHUDElements.muteButton,
});
game.initialize();

window.addEventListener("pagehide", () => game.destroy());
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    game.initialize();
  }
});

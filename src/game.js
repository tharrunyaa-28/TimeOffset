import { GAME_CONFIG } from "./config.js";
import { AssetManager } from "./core/asset-manager.js";
import { GameLoop } from "./core/game-loop.js";
import { InputManager } from "./core/input-manager.js";
import { Renderer } from "./core/renderer.js";
import { StateManager } from "./core/state-manager.js";
import { Player } from "./entities/player.js";
import { TimeOffsetSystem } from "./systems/time-offset-system.js";
import { drawTemporalFacility } from "./systems/temporal-facility.js";
import { drawTimeOffsetDemo, registerTimeOffsetDemo } from "./systems/time-offset-demo.js";
import { PlayingState } from "./states/playing-state.js";
import { TitleState } from "./states/title-state.js";

export class Game {
  constructor({
    canvas,
    startButton,
    instructionsButton,
    instructionsScreen,
    instructionsBackButton,
    titleScreen,
    playingScreen,
    playingBackButton,
    status,
    timeControlPanel,
    hud = null,
  }) {
    if (
      !timeControlPanel ||
      typeof timeControlPanel.update !== "function" ||
      typeof timeControlPanel.announce !== "function" ||
      typeof timeControlPanel.hide !== "function"
    ) {
      throw new TypeError("Game requires a time-control panel.");
    }
    if (
      hud !== null &&
      (!hud ||
        typeof hud.attach !== "function" ||
        typeof hud.detach !== "function" ||
        typeof hud.show !== "function")
    ) {
      throw new TypeError("Game requires a valid game HUD when one is provided.");
    }

    this.canvas = canvas;
    this.startButton = startButton;
    this.instructionsButton = instructionsButton;
    this.instructionsScreen = instructionsScreen;
    this.instructionsBackButton = instructionsBackButton;
    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.playingBackButton = playingBackButton;
    this.status = status;
    this.timeControlPanel = timeControlPanel;
    this.hud = hud;
    this.assetManager = new AssetManager();
    this.inputManager = new InputManager({ canvas });
    this.stateManager = new StateManager();
    this.player = new Player();
    this.timeOffsetSystem = new TimeOffsetSystem();
    registerTimeOffsetDemo(this.timeOffsetSystem);
    this.playingState = null;
    this.renderer = null;
    this.gameLoop = null;
    this.isInitialized = false;
    this.stateContext = {
      game: this,
      input: this.inputManager,
      assets: this.assetManager,
      timeOffsetSystem: this.timeOffsetSystem,
    };

    this.onStart = this.onStart.bind(this);
    this.onOpenInstructions = this.onOpenInstructions.bind(this);
    this.onCloseInstructions = this.onCloseInstructions.bind(this);
    this.onReturnToTitle = this.onReturnToTitle.bind(this);
    this.onRestartLevel = this.onRestartLevel.bind(this);
    this.onTogglePause = this.onTogglePause.bind(this);
    this.onResize = this.onResize.bind(this);
    this.update = this.update.bind(this);
    this.render = this.render.bind(this);
  }

  initialize() {
    if (this.isInitialized) {
      return false;
    }

    if (this.canvas.width !== GAME_CONFIG.canvas.width) {
      this.canvas.width = GAME_CONFIG.canvas.width;
    }
    if (this.canvas.height !== GAME_CONFIG.canvas.height) {
      this.canvas.height = GAME_CONFIG.canvas.height;
    }

    if (!this.gameLoop) {
      this.renderer = new Renderer(this.canvas);
      this.stateManager.register(
        "title",
        new TitleState({ titleScreen: this.titleScreen, playingScreen: this.playingScreen }),
      );
      this.playingState = new PlayingState({
        titleScreen: this.titleScreen,
        playingScreen: this.playingScreen,
        player: this.player,
        timeOffsetSystem: this.timeOffsetSystem,
        timeControlPanel: this.timeControlPanel,
        hud: this.hud,
      });
      this.stateManager.register("playing", this.playingState);
      this.gameLoop = new GameLoop({
        update: this.update,
        render: this.render,
      });
    }

    this.renderer.resize();
    this.inputManager.attach();
    globalThis.window.addEventListener("resize", this.onResize);
    this.startButton.addEventListener("click", this.onStart);
    this.instructionsButton.addEventListener("click", this.onOpenInstructions);
    this.instructionsBackButton.addEventListener("click", this.onCloseInstructions);
    this.playingBackButton.addEventListener("click", this.onReturnToTitle);
    this.hud?.attach({
      onRestart: this.onRestartLevel,
      onTogglePause: this.onTogglePause,
    });
    this.instructionsScreen.hidden = true;
    if (!this.stateManager.currentState) {
      this.stateManager.change("title", this.stateContext);
    }
    this.gameLoop.start();
    this.isInitialized = true;
    return true;
  }

  onStart() {
    this.instructionsScreen.hidden = true;
    this.stateManager.change("playing", this.stateContext);
  }

  onOpenInstructions() {
    this.titleScreen.hidden = true;
    this.instructionsScreen.hidden = false;
    this.instructionsBackButton.focus();
  }

  onCloseInstructions() {
    this.instructionsScreen.hidden = true;
    this.titleScreen.hidden = false;
    this.instructionsButton.focus();
  }

  onReturnToTitle() {
    this.stateManager.change("title", this.stateContext);
    this.startButton.focus();
  }

  onRestartLevel() {
    this.playingState?.restartLevel();
  }

  onTogglePause() {
    this.playingState?.togglePause();
  }

  onResize() {
    this.renderer.resize();
  }

  update(deltaTime) {
    if (
      this.stateManager.currentName === "playing" &&
      !this.playingState?.isPaused
    ) {
      this.timeOffsetSystem.update(deltaTime);
      this.playingState?.updateTimeObjects();
    }
    this.stateContext.deltaTime = deltaTime;
    this.stateManager.update(deltaTime, this.stateContext);
  }

  render(deltaTime, timeSeconds) {
    this.renderer.render(timeSeconds);
    drawTemporalFacility(
      this.renderer,
      timeSeconds,
      this.player.deviceActive,
      this.playingState?.timeObjectsById,
    );
    drawTimeOffsetDemo(this.renderer, this.timeOffsetSystem, timeSeconds);
    this.stateContext.deltaTime = deltaTime;
    this.stateManager.render(this.renderer, this.stateContext);
    this.inputManager.endFrame();
  }

  destroy() {
    if (!this.isInitialized) {
      return false;
    }

    this.gameLoop.stop();
    this.inputManager.detach();
    globalThis.window.removeEventListener("resize", this.onResize);
    this.startButton.removeEventListener("click", this.onStart);
    this.instructionsButton.removeEventListener("click", this.onOpenInstructions);
    this.instructionsBackButton.removeEventListener("click", this.onCloseInstructions);
    this.playingBackButton.removeEventListener("click", this.onReturnToTitle);
    this.hud?.detach();
    this.isInitialized = false;
    return true;
  }
}

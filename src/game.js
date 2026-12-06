import { GAME_CONFIG } from "./config.js";
import { AssetManager } from "./core/asset-manager.js";
import { GameLoop } from "./core/game-loop.js";
import { InputManager } from "./core/input-manager.js";
import { Renderer } from "./core/renderer.js";
import { StateManager } from "./core/state-manager.js";
import { ProgressManager } from "./core/progress-manager.js";
import { AudioManager } from "./core/audio-manager.js";
import { EffectsManager } from "./core/effects-manager.js";
import { Player } from "./entities/player.js";
import { TimeMovingObstacle } from "./entities/time-moving-obstacle.js";
import { TimeOffsetSystem } from "./systems/time-offset-system.js";
import { drawTemporalFacility } from "./systems/temporal-facility.js";
import { drawAdvancedLevelEnvironment } from "./systems/advanced-level-environment.js";
import { drawTimeBasicsEnvironment } from "./systems/time-basics-environment.js";
import { drawSynchronizationEnvironment } from "./systems/synchronization-environment.js";
import { drawTimeOffsetDemo, registerTimeOffsetDemo } from "./systems/time-offset-demo.js";
import { PlayingState } from "./states/playing-state.js";
import { TitleState } from "./states/title-state.js";
import { NavigationState } from "./states/navigation-states.js";

export class Game {
  constructor({
    canvas,
    levelStartButtons,
    instructionsButton,
    freePlayButton,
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
    muteButton = null,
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
    this.levelStartButtons = levelStartButtons ?? {};
    this.startButton = this.levelStartButtons[GAME_CONFIG.levels.timeBasics.id] ?? null;
    this.instructionsButton = instructionsButton;
    this.freePlayButton = freePlayButton;
    this.instructionsScreen = instructionsScreen;
    this.instructionsBackButton = instructionsBackButton;
    this.tutorialPanel = tutorialPanel;
    this.tutorialStepLabel = tutorialStepLabel;
    this.tutorialMessage = tutorialMessage;
    this.levelCompleteScreen = levelCompleteScreen;
    this.levelCompleteRestartButton = levelCompleteRestartButton;
    this.levelCompleteNextButton = levelCompleteNextButton;
    this.levelCompleteTitleButton = levelCompleteTitleButton;
    this.levelCompleteCopy = levelCompleteCopy;
    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.playingSectorLabel = playingSectorLabel;
    this.playingHeading = playingHeading;
    this.playingBackButton = playingBackButton;
    this.status = status;
    this.muteButton = muteButton;
    this.levelSelectButton = levelSelectButton;
    this.levelSelectScreen = levelSelectScreen;
    this.levelSelectGrid = levelSelectGrid;
    this.levelSelectBackButton = levelSelectBackButton;
    this.pausedScreen = pausedScreen;
    this.pausedResumeButton = pausedResumeButton;
    this.pausedRestartButton = pausedRestartButton;
    this.pausedTitleButton = pausedTitleButton;
    this.gameOverButton = gameOverButton;
    this.gameOverScreen = gameOverScreen;
    this.gameOverRetryButton = gameOverRetryButton;
    this.gameOverTitleButton = gameOverTitleButton;
    this.gameCompleteScreen = gameCompleteScreen;
    this.gameCompleteReplayButton = gameCompleteReplayButton;
    this.gameCompleteTitleButton = gameCompleteTitleButton;
    this.timeControlPanel = timeControlPanel;
    this.hud = hud;
    this.assetManager = new AssetManager();
    this.inputManager = new InputManager({ canvas });
    this.stateManager = new StateManager();
    this.player = new Player();
    this.timeOffsetSystem = new TimeOffsetSystem();
    registerTimeOffsetDemo(this.timeOffsetSystem);
    this.playingState = null;
    this.timeBasicsState = null;
    this.synchronizationState = null;
    this.levelStates = new Map();
    this.renderer = null;
    this.gameLoop = null;
    this.isInitialized = false;
    this.progressManager = new ProgressManager();
    this.audioManager = new AudioManager();
    this.effectsManager = new EffectsManager();
    this.pausedFromStateName = null;
    this.lastPlayingStateName = null;
    this.stateContext = {
      game: this,
      input: this.inputManager,
      assets: this.assetManager,
      timeOffsetSystem: this.timeOffsetSystem,
    };

    this.onStartLevel = this.onStartLevel.bind(this);
    this.onStartFreePlay = this.onStartFreePlay.bind(this);
    this.onOpenInstructions = this.onOpenInstructions.bind(this);
    this.onCloseInstructions = this.onCloseInstructions.bind(this);
    this.onReturnToTitle = this.onReturnToTitle.bind(this);
    this.onRestartLevel = this.onRestartLevel.bind(this);
    this.onTogglePause = this.onTogglePause.bind(this);
    this.onToggleMute = this.onToggleMute.bind(this);
    this.onLevelCompleteTitle = this.onLevelCompleteTitle.bind(this);
    this.onOpenLevelSelect = this.onOpenLevelSelect.bind(this);
    this.onCloseLevelSelect = this.onCloseLevelSelect.bind(this);
    this.onNextLevel = this.onNextLevel.bind(this);
    this.onOpenGameOver = this.onOpenGameOver.bind(this);
    this.onRetryGameOver = this.onRetryGameOver.bind(this);
    this.onResumePaused = this.onResumePaused.bind(this);
    this.onRestartPaused = this.onRestartPaused.bind(this);
    this.onTitlePaused = this.onReturnToTitle.bind(this);
    this.onReplayGameComplete = this.onReplayGameComplete.bind(this);
    this.onResize = this.onResize.bind(this);
    this.update = this.update.bind(this);
    this.render = this.render.bind(this);
    this.levelStartHandlers = new Map(
      Object.values(GAME_CONFIG.levels).map((levelConfig) => [
        levelConfig.id,
        () => this.onStartLevel(levelConfig.id),
      ]),
    );
    this.levelEnvironmentRenderers = new Map([
      [
        "synchronization",
        (renderer, timeSeconds, state) =>
          drawSynchronizationEnvironment(renderer, timeSeconds, {
            platforms: state.levelConfig.platforms.map(({ id }) =>
              state.timeObjectsById.get(id),
            ),
            hazards: state.hazards,
            door: state.timeObjectsById.get(state.puzzleConfig.doorId),
            manualSwitch: state.manualSwitch,
            isSwitchNearby: state.isTutorialSwitchNearby,
            floorSections: state.levelConfig.floorSections,
          }),
      ],
      [
        "advanced",
        (renderer, timeSeconds, state) =>
          drawAdvancedLevelEnvironment(renderer, timeSeconds, {
            ...state.levelConfig,
            platforms: state.levelConfig.platforms.map(({ id }) =>
              state.timeObjectsById.get(id),
            ),
            doors: (state.levelConfig.doors ?? []).map(({ id }) =>
              state.timeObjectsById.get(id),
            ),
            hazards: state.hazards,
            obstacles: state.timeObjects.filter(
              (object) => object instanceof TimeMovingObstacle,
            ),
            manualSwitches: state.manualSwitches,
            switchProximityStates: state.manualSwitches.map(
              (manualSwitch) =>
                state.switchProximityStates.get(manualSwitch.id) === true,
            ),
          }),
      ],
    ]);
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
        new TitleState({
          titleScreen: this.titleScreen,
          playingScreen: this.playingScreen,
          hud: this.hud,
          overlayScreens: [
            this.instructionsScreen,
            this.levelSelectScreen,
            this.pausedScreen,
            this.gameOverScreen,
            this.gameCompleteScreen,
          ],
        }),
      );
      this.stateManager.register(
        "level-select",
        new NavigationState({ screen: this.levelSelectScreen }),
      );
      this.stateManager.register(
        "instructions",
        new NavigationState({ screen: this.instructionsScreen }),
      );
      this.stateManager.register(
        "paused",
        new NavigationState({ screen: this.pausedScreen }),
      );
      this.stateManager.register(
        "game-over",
        new NavigationState({ screen: this.gameOverScreen }),
      );
      this.stateManager.register(
        "game-complete",
        new NavigationState({ screen: this.gameCompleteScreen }),
      );
      this.playingState = new PlayingState({
        titleScreen: this.titleScreen,
        playingScreen: this.playingScreen,
        playingSectorLabel: this.playingSectorLabel,
        playingHeading: this.playingHeading,
        player: this.player,
        timeOffsetSystem: this.timeOffsetSystem,
        timeControlPanel: this.timeControlPanel,
        hud: this.hud,
        onLevelComplete: ({ levelConfig }) => this.handleLevelComplete(levelConfig),
        audioManager: this.audioManager,
        effectsManager: this.effectsManager,
      });
      this.stateManager.register("playing", this.playingState);
      for (const levelConfig of Object.values(GAME_CONFIG.levels)) {
        const levelButton = this.levelStartButtons[levelConfig.id];
        if (
          !levelButton ||
          typeof levelButton.addEventListener !== "function" ||
          typeof levelButton.removeEventListener !== "function"
        ) {
          throw new TypeError(
            `Game requires a title-screen button for "${levelConfig.id}".`,
          );
        }
        const levelState = new PlayingState({
          titleScreen: this.titleScreen,
          playingScreen: this.playingScreen,
          playingSectorLabel: this.playingSectorLabel,
          playingHeading: this.playingHeading,
          player: this.player,
          timeOffsetSystem: new TimeOffsetSystem(),
          timeControlPanel: this.timeControlPanel,
          hud: this.hud,
          levelConfig,
          tutorialPanel: this.tutorialPanel,
          tutorialStepLabel: this.tutorialStepLabel,
          tutorialMessage: this.tutorialMessage,
          levelCompleteScreen: this.levelCompleteScreen,
          levelCompleteRestartButton: this.levelCompleteRestartButton,
          levelCompleteCopy: this.levelCompleteCopy,
          onLevelComplete: ({ levelConfig }) => this.handleLevelComplete(levelConfig),
          audioManager: this.audioManager,
          effectsManager: this.effectsManager,
        });
        this.levelStates.set(levelConfig.id, levelState);
        this.stateManager.register(levelConfig.id, levelState);
      }
      this.timeBasicsState = this.levelStates.get(GAME_CONFIG.levels.timeBasics.id);
      this.synchronizationState = this.levelStates.get(
        GAME_CONFIG.levels.synchronization.id,
      );
      this.gameLoop = new GameLoop({
        update: this.update,
        render: this.render,
      });
    }

    this.renderer.resize();
    this.inputManager.attach();
    globalThis.window.addEventListener("resize", this.onResize);
    for (const [levelId, handler] of this.levelStartHandlers) {
      this.levelStartButtons[levelId].addEventListener("click", handler);
    }
    this.freePlayButton.addEventListener("click", this.onStartFreePlay);
    this.levelSelectButton.addEventListener("click", this.onOpenLevelSelect);
    this.levelSelectBackButton.addEventListener("click", this.onCloseLevelSelect);
    this.levelCompleteNextButton.addEventListener("click", this.onNextLevel);
    this.gameOverButton.addEventListener("click", this.onOpenGameOver);
    this.gameOverRetryButton.addEventListener("click", this.onRetryGameOver);
    this.gameOverTitleButton.addEventListener("click", this.onReturnToTitle);
    this.pausedResumeButton.addEventListener("click", this.onResumePaused);
    this.pausedRestartButton.addEventListener("click", this.onRestartPaused);
    this.pausedTitleButton.addEventListener("click", this.onTitlePaused);
    this.gameCompleteReplayButton.addEventListener("click", this.onReplayGameComplete);
    this.gameCompleteTitleButton.addEventListener("click", this.onReturnToTitle);
    this.instructionsButton.addEventListener("click", this.onOpenInstructions);
    this.instructionsBackButton.addEventListener("click", this.onCloseInstructions);
    this.playingBackButton.addEventListener("click", this.onReturnToTitle);
    this.levelCompleteTitleButton.addEventListener("click", this.onLevelCompleteTitle);
    this.levelCompleteRestartButton.addEventListener("click", this.onRestartLevel);
    this.hud?.attach({
      onRestart: this.onRestartLevel,
      onTogglePause: this.onTogglePause,
      onToggleMute: this.onToggleMute,
    });
    this.instructionsScreen.hidden = true;
    if (!this.stateManager.currentState) {
      this.stateManager.change("title", this.stateContext);
    }
    this.updateLevelButtonLocks();
    this.gameLoop.start();
    this.isInitialized = true;
    return true;
  }

  onStartLevel(levelId) {
    this.audioManager.unlock();
    this.audioManager.startAmbience();
    if (!this.progressManager.isUnlocked(levelId)) {
      this.status.textContent = "LEVEL LOCKED / COMPLETE THE PREVIOUS LEVEL";
      return false;
    }
    this.instructionsScreen.hidden = true;
    this.stateManager.change(levelId, this.stateContext);
    this.lastPlayingStateName = levelId;
    return true;
  }

  onStartFreePlay() {
    this.instructionsScreen.hidden = true;
    this.stateManager.change("playing", this.stateContext);
    this.lastPlayingStateName = "playing";
  }

  onOpenInstructions() {
    this.stateManager.change("instructions", this.stateContext);
    this.instructionsBackButton.focus();
  }

  onCloseInstructions() {
    this.stateManager.change("title", this.stateContext);
    this.instructionsButton.focus();
  }

  onOpenLevelSelect() {
    this.titleScreen.hidden = true;
    this.renderLevelSelect();
    this.stateManager.change("level-select", this.stateContext);
  }

  onCloseLevelSelect() {
    this.stateManager.change("title", this.stateContext);
    this.levelSelectButton.focus();
  }

  renderLevelSelect() {
    this.levelSelectGrid.replaceChildren();
    for (const levelConfig of Object.values(GAME_CONFIG.levels)) {
      const unlocked = this.progressManager.isUnlocked(levelConfig.id);
      const completed = this.progressManager.isCompleted(levelConfig.id);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `button ${unlocked ? "button-primary" : "button-secondary"}`;
      button.disabled = !unlocked;
      button.textContent = unlocked
        ? `LEVEL ${levelConfig.levelNumber} / ${levelConfig.label}${completed ? " / COMPLETE" : ""}`
        : `LEVEL ${levelConfig.levelNumber} / LOCKED`;
      if (unlocked) {
        button.addEventListener("click", () => this.onStartLevel(levelConfig.id));
      }
      this.levelSelectGrid.append(button);
    }
  }

  onOpenGameOver() {
    this.stateManager.change("game-over", this.stateContext);
  }

  onRetryGameOver() {
    if (this.lastPlayingStateName) {
      this.stateManager.change(this.lastPlayingStateName, this.stateContext);
      this.getActivePlayingState()?.restartLevel();
    } else {
      this.stateManager.change("title", this.stateContext);
    }
  }

  updateLevelButtonLocks() {
    for (const levelConfig of Object.values(GAME_CONFIG.levels)) {
      const button = this.levelStartButtons[levelConfig.id];
      if (button) button.disabled = !this.progressManager.isUnlocked(levelConfig.id);
    }
  }

  onReturnToTitle() {
    this.pausedFromStateName = null;
    this.stateManager.change("title", this.stateContext);
    this.startButton?.focus();
  }

  onRestartLevel() {
    this.getActivePlayingState()?.restartLevel();
  }

  onToggleMute() {
    const muted = this.audioManager.toggleMute();
    this.hud?.setMuted(muted);
    this.hud?.announce(muted ? "Audio muted." : "Audio enabled.");
    return muted;
  }

  onTogglePause() {
    const active = this.getActivePlayingState();
    if (!active) return;
    active.togglePause();
    if (active.isPaused) {
      this.audioManager.stopAmbience();
      this.pausedFromStateName = this.stateManager.currentName;
      this.stateManager.currentName = "paused";
      this.pausedScreen.hidden = false;
    } else {
      this.pausedScreen.hidden = true;
      if (this.pausedFromStateName) {
        this.stateManager.currentName = this.pausedFromStateName;
      }
    }
  }

  onResumePaused() {
    const active = this.getActivePlayingState();
    if (active?.isPaused) active.togglePause();
    this.audioManager.startAmbience();
    this.pausedScreen.hidden = true;
    if (this.pausedFromStateName) this.stateManager.currentName = this.pausedFromStateName;
  }

  onRestartPaused() {
    this.pausedScreen.hidden = true;
    this.getActivePlayingState()?.restartLevel();
    if (this.pausedFromStateName) this.stateManager.currentName = this.pausedFromStateName;
  }

  onReplayGameComplete() {
    const finalLevelId = GAME_CONFIG.levels.masterOfTime.id;
    this.stateManager.change(finalLevelId, this.stateContext);
    this.lastPlayingStateName = finalLevelId;
  }

  onLevelCompleteTitle() {
    this.onReturnToTitle();
  }

  handleLevelComplete(levelConfig) {
    if (!levelConfig) return;
    const levelIds = Object.values(GAME_CONFIG.levels).map(({ id }) => id);
    const index = levelIds.indexOf(levelConfig.id);
    const nextLevelId = levelIds[index + 1] ?? null;
    this.progressManager.completeLevel(levelConfig.id, nextLevelId);
    this.updateLevelButtonLocks();
    if (levelConfig.id === GAME_CONFIG.levels.masterOfTime.id) {
      this.levelCompleteScreen.hidden = true;
      this.stateManager.change("game-complete", this.stateContext);
      return;
    }
    this.levelCompleteNextButton.hidden = !nextLevelId;
    this.levelCompleteNextButton.textContent = nextLevelId
      ? `NEXT / LEVEL ${index + 2}`
      : "NEXT LEVEL";
  }

  onNextLevel() {
    const active = this.getActivePlayingState();
    const levelIds = Object.values(GAME_CONFIG.levels).map(({ id }) => id);
    const index = levelIds.indexOf(active?.levelConfig?.id);
    const nextLevelId = levelIds[index + 1];
    if (nextLevelId) this.onStartLevel(nextLevelId);
  }

  getActivePlayingState() {
    if (this.stateManager.currentName === "paused" && this.pausedFromStateName) {
      const pausedLevelState = this.levelStates.get(this.pausedFromStateName);
      return pausedLevelState ?? (this.pausedFromStateName === "playing" ? this.playingState : null);
    }
    const levelState = this.levelStates.get(this.stateManager.currentName);
    if (levelState) {
      return levelState;
    }
    return this.stateManager.currentName === "playing" ? this.playingState : null;
  }

  onResize() {
    this.renderer.resize();
  }

  update(deltaTime) {
    const activeState = this.getActivePlayingState();
    const activeTimeOffsetSystem =
      activeState?.timeOffsetSystem ?? this.timeOffsetSystem;
    const isPlaying =
      this.stateManager.currentName === "paused" ||
      this.stateManager.currentName === "playing" ||
      this.levelStates.has(this.stateManager.currentName);
    if (
      isPlaying &&
      !activeState?.isPaused &&
      !activeState?.isLevelComplete
    ) {
      activeTimeOffsetSystem.update(deltaTime);
      activeState?.updateTimeObjects();
    }
    this.stateContext.timeOffsetSystem = activeTimeOffsetSystem;
    this.stateContext.deltaTime = deltaTime;
    this.stateManager.update(deltaTime, this.stateContext);
  }

  render(deltaTime, timeSeconds) {
    this.renderer.render(timeSeconds);
    const activeState = this.getActivePlayingState();
    const levelRenderer = this.levelEnvironmentRenderers.get(
      activeState?.levelConfig?.environment,
    );
    if (levelRenderer) {
      levelRenderer(this.renderer, timeSeconds, activeState);
    } else if (activeState?.levelConfig) {
      drawTimeBasicsEnvironment(this.renderer, timeSeconds, {
        ...activeState.levelConfig,
        platform: activeState.timeObjectsById.get(activeState.puzzleConfig.platformId),
        door: activeState.timeObjectsById.get(activeState.puzzleConfig.doorId),
        manualSwitch: activeState.manualSwitch,
        isSwitchNearby: activeState.isTutorialSwitchNearby,
      });
    } else {
      drawTemporalFacility(
        this.renderer,
        timeSeconds,
        this.player.deviceActive,
        this.playingState?.timeObjectsById,
      );
      drawTimeOffsetDemo(this.renderer, this.timeOffsetSystem, timeSeconds);
    }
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
    for (const [levelId, handler] of this.levelStartHandlers) {
      this.levelStartButtons[levelId].removeEventListener("click", handler);
    }
    this.freePlayButton.removeEventListener("click", this.onStartFreePlay);
    this.levelSelectButton.removeEventListener("click", this.onOpenLevelSelect);
    this.levelSelectBackButton.removeEventListener("click", this.onCloseLevelSelect);
    this.levelCompleteNextButton.removeEventListener("click", this.onNextLevel);
    this.gameOverButton.removeEventListener("click", this.onOpenGameOver);
    this.gameOverRetryButton.removeEventListener("click", this.onRetryGameOver);
    this.gameOverTitleButton.removeEventListener("click", this.onReturnToTitle);
    this.pausedResumeButton.removeEventListener("click", this.onResumePaused);
    this.pausedRestartButton.removeEventListener("click", this.onRestartPaused);
    this.pausedTitleButton.removeEventListener("click", this.onTitlePaused);
    this.gameCompleteReplayButton.removeEventListener("click", this.onReplayGameComplete);
    this.gameCompleteTitleButton.removeEventListener("click", this.onReturnToTitle);
    this.instructionsButton.removeEventListener("click", this.onOpenInstructions);
    this.instructionsBackButton.removeEventListener("click", this.onCloseInstructions);
    this.playingBackButton.removeEventListener("click", this.onReturnToTitle);
    this.levelCompleteTitleButton.removeEventListener("click", this.onLevelCompleteTitle);
    this.levelCompleteRestartButton.removeEventListener("click", this.onRestartLevel);
    this.hud?.detach();
    this.isInitialized = false;
    return true;
  }
}

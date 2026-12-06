import { GAME_CONFIG } from "../config.js";

function assertElements(elements) {
  for (const [name, element] of Object.entries(elements)) {
    if (name === "muteButton" && element === null) continue;
    if (!element || typeof element !== "object") {
      throw new TypeError(`Game HUD requires its ${name} element.`);
    }
  }
}

function formatTime(seconds) {
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export class GameHUD {
  constructor({
    root,
    levelName,
    timerLabel,
    timerValue,
    scoreValue,
    playerStatus,
    selectedObject,
    selectedOffset,
    objectiveCount,
    objectiveProgress,
    synchronizationStatus,
    pauseStatus,
    announcement,
    restartButton,
    pauseButton,
    muteButton = null,
    timerConfig = GAME_CONFIG.hud.timer,
  }) {
    const elements = {
      root,
      levelName,
      timerLabel,
      timerValue,
      scoreValue,
      playerStatus,
      selectedObject,
      selectedOffset,
      objectiveCount,
      objectiveProgress,
      synchronizationStatus,
      pauseStatus,
      announcement,
      restartButton,
      pauseButton,
      muteButton,
    };
    assertElements(elements);
    if (
      !("hidden" in root) ||
      !("hidden" in pauseStatus) ||
      !("textContent" in announcement) ||
      !synchronizationStatus.style ||
      !synchronizationStatus.dataset ||
      typeof objectiveProgress.setAttribute !== "function" ||
      typeof restartButton.addEventListener !== "function" ||
      typeof restartButton.removeEventListener !== "function" ||
      typeof pauseButton.addEventListener !== "function" ||
      typeof pauseButton.removeEventListener !== "function"
    ) {
      throw new TypeError("Game HUD elements do not support the required visibility and controls.");
    }
    const timer = timerConfig;
    if (
      !timer ||
      typeof timer !== "object" ||
      !["elapsed", "countdown"].includes(timer.mode) ||
      (timer.mode === "countdown" &&
        (!Number.isFinite(timer.timeLimitSeconds) || timer.timeLimitSeconds <= 0))
    ) {
      throw new TypeError("Game HUD requires a valid configurable timer mode.");
    }

    this.elements = elements;
    this.timer = timer;
    this.isAttached = false;
    this.onRestart = null;
    this.onTogglePause = null;
    this.onToggleMute = null;
    this.handleRestart = () => this.onRestart?.();
    this.handlePause = () => this.onTogglePause?.();
    this.handleMute = () => this.onToggleMute?.();
    root.hidden = true;
    this.elements.levelName.textContent = GAME_CONFIG.hud.levelLabel;
    this.elements.timerLabel.textContent =
      timer.mode === "countdown" ? "TIME REMAINING" : "ELAPSED TIME";
  }

  attach({ onRestart, onTogglePause, onToggleMute = null }) {
    if (typeof onRestart !== "function" || typeof onTogglePause !== "function") {
      throw new TypeError("Game HUD controls require restart and pause handlers.");
    }
    if (this.isAttached) {
      return false;
    }
    this.onRestart = onRestart;
    this.onTogglePause = onTogglePause;
    this.onToggleMute = typeof onToggleMute === "function" ? onToggleMute : null;
    this.elements.restartButton.addEventListener("click", this.handleRestart);
    this.elements.pauseButton.addEventListener("click", this.handlePause);
    if (this.elements.muteButton) {
      this.elements.muteButton.addEventListener("click", this.handleMute);
    }
    this.isAttached = true;
    return true;
  }

  detach() {
    if (!this.isAttached) {
      return false;
    }
    this.elements.restartButton.removeEventListener("click", this.handleRestart);
    this.elements.pauseButton.removeEventListener("click", this.handlePause);
    if (this.elements.muteButton) {
      this.elements.muteButton.removeEventListener("click", this.handleMute);
    }
    this.onRestart = null;
    this.onTogglePause = null;
    this.isAttached = false;
    return true;
  }

  update({
    elapsedTime,
    score,
    levelLabel = GAME_CONFIG.hud.levelLabel,
    playerStatus,
    selectedObject,
    selectedOffset,
    completedObjectives,
    totalObjectives,
    isSynchronized,
    isPaused,
  }) {
    if (
      !Number.isFinite(elapsedTime) ||
      elapsedTime < 0 ||
      !Number.isInteger(score) ||
      score < 0 ||
      typeof levelLabel !== "string" ||
      levelLabel.trim().length === 0 ||
      typeof playerStatus !== "string" ||
      typeof selectedObject !== "string" ||
      (selectedOffset !== null && !Number.isFinite(selectedOffset)) ||
      !Number.isInteger(completedObjectives) ||
      !Number.isInteger(totalObjectives) ||
      totalObjectives <= 0 ||
      completedObjectives < 0 ||
      completedObjectives > totalObjectives ||
      typeof isSynchronized !== "boolean" ||
      typeof isPaused !== "boolean"
    ) {
      throw new TypeError("Game HUD updates require valid gameplay status values.");
    }

    const seconds =
      this.timer.mode === "countdown"
        ? Math.max(0, this.timer.timeLimitSeconds - elapsedTime)
        : elapsedTime;
    this.elements.levelName.textContent = levelLabel;
    this.elements.timerValue.textContent = formatTime(seconds);
    this.elements.scoreValue.textContent = score.toLocaleString("en-US");
    this.elements.playerStatus.textContent = playerStatus;
    this.elements.selectedObject.textContent = selectedObject;
    this.elements.selectedOffset.textContent =
      selectedOffset === null ? "N/A" : `${selectedOffset >= 0 ? "+" : ""}${selectedOffset.toFixed(2)} s`;
    this.elements.objectiveCount.textContent = `${completedObjectives} / ${totalObjectives}`;
    this.elements.objectiveProgress.max = totalObjectives;
    this.elements.objectiveProgress.value = completedObjectives;
    this.elements.objectiveProgress.setAttribute("aria-valuenow", String(completedObjectives));
    this.elements.objectiveProgress.setAttribute("aria-valuemax", String(totalObjectives));
    this.elements.synchronizationStatus.textContent = isSynchronized ? "ALIGNED" : "WAITING";
    this.elements.synchronizationStatus.dataset.state = isSynchronized ? "aligned" : "waiting";
    this.elements.synchronizationStatus.style.color = isSynchronized
      ? GAME_CONFIG.colors.green
      : GAME_CONFIG.colors.orange;
    this.elements.pauseButton.textContent = isPaused ? "RESUME" : "PAUSE";
    this.elements.pauseButton.setAttribute("aria-pressed", String(isPaused));
    this.elements.pauseStatus.hidden = !isPaused;
  }

  setMuted(muted) {
    if (this.elements.muteButton) {
      this.elements.muteButton.textContent = muted ? "UNMUTE" : "MUTE";
      this.elements.muteButton.setAttribute("aria-pressed", String(muted));
    }
  }

  announce(message) {
    if (typeof message !== "string") {
      throw new TypeError("Game HUD announcements must be text.");
    }
    this.elements.announcement.textContent = message;
  }

  show() {
    this.elements.root.hidden = false;
  }

  hide() {
    this.elements.root.hidden = true;
  }
}

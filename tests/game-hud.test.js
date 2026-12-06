import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../src/config.js";
import { GameHUD } from "../src/ui/game-hud.js";

function createElement() {
  const listeners = new Map();
  return {
    hidden: true,
    textContent: "",
    value: 0,
    max: 1,
    dataset: {},
    style: {},
    attributes: new Map(),
    setAttribute(name, value) {
      this.attributes.set(name, value);
    },
    addEventListener(name, listener) {
      listeners.set(name, listener);
    },
    removeEventListener(name) {
      listeners.delete(name);
    },
    click() {
      listeners.get("click")?.();
    },
  };
}

function createHUDElements() {
  return {
    root: createElement(),
    levelName: createElement(),
    timerLabel: createElement(),
    timerValue: createElement(),
    scoreValue: createElement(),
    playerStatus: createElement(),
    selectedObject: createElement(),
    selectedOffset: createElement(),
    objectiveCount: createElement(),
    objectiveProgress: createElement(),
    synchronizationStatus: createElement(),
    pauseStatus: createElement(),
    announcement: createElement(),
    restartButton: createElement(),
    pauseButton: createElement(),
  };
}

function createStatus(overrides = {}) {
  return {
    elapsedTime: 125.8,
    score: 1250,
    playerStatus: "WALKING",
    selectedObject: "Exit door",
    selectedOffset: -1.25,
    completedObjectives: 1,
    totalObjectives: 2,
    isSynchronized: false,
    isPaused: false,
    ...overrides,
  };
}

test("DOM HUD displays live gameplay status and binds accessible restart/pause controls", () => {
  const elements = createHUDElements();
  const hud = new GameHUD(elements);
  let restarts = 0;
  let pauseToggles = 0;

  assert.equal(elements.root.hidden, true);
  assert.equal(elements.levelName.textContent, GAME_CONFIG.hud.levelLabel);
  assert.equal(elements.timerLabel.textContent, "ELAPSED TIME");
  assert.equal(hud.attach({
    onRestart: () => {
      restarts += 1;
    },
    onTogglePause: () => {
      pauseToggles += 1;
    },
  }), true);
  elements.restartButton.click();
  elements.pauseButton.click();
  assert.equal(restarts, 1);
  assert.equal(pauseToggles, 1);

  hud.show();
  hud.update(createStatus({ isPaused: true }));
  assert.equal(elements.root.hidden, false);
  assert.equal(elements.timerValue.textContent, "02:05");
  assert.equal(elements.scoreValue.textContent, "1,250");
  assert.equal(elements.playerStatus.textContent, "WALKING");
  assert.equal(elements.selectedObject.textContent, "Exit door");
  assert.equal(elements.selectedOffset.textContent, "-1.25 s");
  assert.equal(elements.objectiveCount.textContent, "1 / 2");
  assert.equal(elements.objectiveProgress.value, 1);
  assert.equal(elements.objectiveProgress.max, 2);
  assert.equal(elements.objectiveProgress.attributes.get("aria-valuenow"), "1");
  assert.equal(elements.synchronizationStatus.textContent, "WAITING");
  assert.equal(elements.pauseButton.textContent, "RESUME");
  assert.equal(elements.pauseButton.attributes.get("aria-pressed"), "true");
  assert.equal(elements.pauseStatus.hidden, false);

  assert.equal(hud.detach(), true);
  elements.restartButton.click();
  assert.equal(restarts, 1);
  hud.hide();
  assert.equal(elements.root.hidden, true);
});

test("HUD supports configured countdowns and rejects invalid gameplay status", () => {
  const elements = createHUDElements();
  const hud = new GameHUD({
    ...elements,
    timerConfig: { mode: "countdown", timeLimitSeconds: 90 },
  });
  hud.update(createStatus({
    elapsedTime: 31.2,
    score: 0,
    playerStatus: "IDLE",
    selectedObject: "NONE",
    selectedOffset: null,
    completedObjectives: 0,
    isSynchronized: true,
  }));

  assert.equal(elements.timerLabel.textContent, "TIME REMAINING");
  assert.equal(elements.timerValue.textContent, "00:58");
  assert.equal(elements.selectedOffset.textContent, "N/A");
  assert.equal(elements.synchronizationStatus.textContent, "ALIGNED");
  assert.throws(() => hud.update(createStatus({ completedObjectives: 3 })), /valid gameplay status/i);
  assert.throws(
    () => new GameHUD({ ...createHUDElements(), timerConfig: { mode: "countdown", timeLimitSeconds: 0 } }),
    /valid configurable timer/i,
  );
});

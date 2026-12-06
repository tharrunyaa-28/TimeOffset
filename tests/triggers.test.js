import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../src/config.js";
import { ManualSwitch, PressureSwitch } from "../src/entities/interactive-switch.js";
import { Player } from "../src/entities/player.js";
import { TimeOffsetSystem } from "../src/systems/time-offset-system.js";
import {
  ObjectiveTrigger,
  ProximityTrigger,
  TimedActivationTrigger,
  TriggerSystem,
} from "../src/systems/trigger-system.js";
import { PlayingState } from "../src/states/playing-state.js";

function createSwitchOptions(overrides = {}) {
  return {
    id: "test-switch",
    displayName: "Test switch",
    x: 100,
    y: 200,
    width: 80,
    height: 24,
    ...overrides,
  };
}

function createInput(pressed = [], down = []) {
  const keys = new Set(pressed.map((key) => key.toLowerCase()));
  const keysDown = new Set(down.map((key) => key.toLowerCase()));
  return {
    wasKeyPressed: (key) => keys.has(key.toLowerCase()),
    isKeyDown: (key) => keysDown.has(key.toLowerCase()),
    wasPointerPressed: () => false,
    getPointerPosition: () => ({ x: 0, y: 0, inside: false }),
  };
}

function createPlayingState(hud = null) {
  const messages = [];
  const timeOffsetSystem = new TimeOffsetSystem();
  const panel = {
    update() {},
    announce(message) {
      messages.push(message);
    },
    hide() {},
  };
  const state = new PlayingState({
    titleScreen: {},
    playingScreen: {
      focus() {},
      classList: { add() {}, remove() {} },
    },
    player: new Player(),
    timeOffsetSystem,
    timeControlPanel: panel,
    hud,
  });
  return { state, messages, timeOffsetSystem };
}

function createTimeBasicsState() {
  const messages = [];
  const timeOffsetSystem = new TimeOffsetSystem();
  const panel = {
    update() {},
    announce(message) {
      messages.push(message);
    },
    hide() {},
  };
  const levelCompleteScreen = { hidden: true };
  const levelCompleteCopy = {
    label: { textContent: "" },
    title: { textContent: "" },
    message: { textContent: "" },
  };
  let completionFocusCount = 0;
  const state = new PlayingState({
    titleScreen: {},
    playingScreen: {
      focus() {},
      classList: { add() {}, remove() {} },
    },
    player: new Player(),
    timeOffsetSystem,
    timeControlPanel: panel,
    levelConfig: GAME_CONFIG.levels.timeBasics,
    tutorialPanel: { hidden: true },
    tutorialStepLabel: { textContent: "" },
    tutorialMessage: { textContent: "" },
    levelCompleteScreen,
    levelCompleteRestartButton: {
      focus() {
        completionFocusCount += 1;
      },
    },
    levelCompleteCopy,
  });
  return {
    state,
    messages,
    timeOffsetSystem,
    levelCompleteScreen,
    levelCompleteCopy,
    getCompletionFocusCount: () => completionFocusCount,
  };
}

function createLevelState(levelConfig) {
  const messages = [];
  const timeOffsetSystem = new TimeOffsetSystem();
  const panel = {
    update() {},
    announce(message) {
      messages.push(message);
    },
    hide() {},
  };
  const levelCompleteScreen = { hidden: true };
  const levelCompleteCopy = {
    label: { textContent: "" },
    title: { textContent: "" },
    message: { textContent: "" },
  };
  const state = new PlayingState({
    titleScreen: {},
    playingScreen: {
      focus() {},
      classList: { add() {}, remove() {} },
    },
    player: new Player(),
    timeOffsetSystem,
    timeControlPanel: panel,
    levelConfig,
    tutorialPanel: { hidden: true },
    tutorialStepLabel: { textContent: "" },
    tutorialMessage: { textContent: "" },
    levelCompleteScreen,
    levelCompleteRestartButton: { focus() {} },
    levelCompleteCopy,
  });
  return {
    state,
    messages,
    timeOffsetSystem,
    levelCompleteScreen,
    levelCompleteCopy,
  };
}

function createSynchronizationState() {
  return createLevelState(GAME_CONFIG.levels.synchronization);
}

function pressLevelSwitch(state, manualSwitch) {
  state.player.x =
    manualSwitch.x + manualSwitch.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0.01, { input: createInput(["e"]) });
}

test("manual switch toggles once and enforces its cooldown", () => {
  const manualSwitch = new ManualSwitch(createSwitchOptions({ cooldown: 0.5 }));

  assert.equal(manualSwitch.interact(), true);
  assert.equal(manualSwitch.isActive, true);
  assert.equal(manualSwitch.interact(), false);
  assert.equal(manualSwitch.isActive, true);

  manualSwitch.update(0.5);
  assert.equal(manualSwitch.interact(), true);
  assert.equal(manualSwitch.isActive, false);
  assert.throws(() => manualSwitch.update(-1), /delta time/i);
});

test("pressure switch reports only player overlap state transitions", () => {
  const pressureSwitch = new PressureSwitch(createSwitchOptions());
  const player = { x: 110, y: 180, width: 20, height: 30 };

  assert.equal(pressureSwitch.update(player), true);
  assert.equal(pressureSwitch.isActive, true);
  assert.equal(pressureSwitch.update(player), false);

  player.x = 300;
  assert.equal(pressureSwitch.update(player), true);
  assert.equal(pressureSwitch.isActive, false);
  assert.throws(() => pressureSwitch.update(null), /player/i);
});

test("proximity trigger emits one entry and one exit per visit", () => {
  const trigger = new ProximityTrigger({ id: "near-console", x: 100, y: 100, range: 20 });
  const player = { x: 90, y: 90, width: 20, height: 20 };

  assert.deepEqual(trigger.update(player), {
    entered: true,
    exited: false,
    isInside: true,
  });
  assert.deepEqual(trigger.update(player), {
    entered: false,
    exited: false,
    isInside: true,
  });
  player.x = 200;
  assert.deepEqual(trigger.update(player), {
    entered: false,
    exited: true,
    isInside: false,
  });
});

test("timed activation is deterministic, cancellable, and fires once", () => {
  const activations = [];
  const trigger = new TimedActivationTrigger({
    id: "delayed-action",
    delay: 1,
    onActivate: (payload) => activations.push(payload.value),
  });

  assert.equal(trigger.schedule({ value: "first" }), true);
  assert.equal(trigger.schedule({ value: "duplicate" }), false);
  assert.equal(trigger.update(0.4), false);
  assert.equal(trigger.update(0.59), false);
  assert.equal(trigger.update(0.01), true);
  assert.deepEqual(activations, ["first"]);
  assert.equal(trigger.update(1), false);

  assert.equal(trigger.schedule({ value: "cancelled" }), true);
  assert.equal(trigger.cancel(), true);
  assert.equal(trigger.update(1), false);
  assert.deepEqual(activations, ["first"]);
  assert.throws(() => trigger.update(-0.1), /delta time/i);
});

test("objective trigger supports all/any conditions and one-shot completion", () => {
  const all = new ObjectiveTrigger({ id: "all-ready", conditions: ["door", "platform"] });
  assert.equal(all.update({ door: true, platform: false }), false);
  assert.equal(all.update({ door: true, platform: true }), true);
  assert.equal(all.update({ door: false, platform: false }), false);
  all.reset();
  assert.equal(all.update({ door: true, platform: true }), true);

  const any = new ObjectiveTrigger({
    id: "any-ready",
    conditions: ["door", "platform"],
    mode: "any",
  });
  assert.equal(any.update({ door: false, platform: true }), true);
});

test("trigger system dispatches connected actions in deterministic queued order", () => {
  const triggerSystem = new TriggerSystem();
  const events = [];
  triggerSystem.connect("start", () => {
    events.push("start-first");
    triggerSystem.emit("finish");
  });
  triggerSystem.connect("start", () => events.push("start-second"));
  triggerSystem.connect("finish", () => events.push("finish"));

  triggerSystem.emit("start");
  assert.deepEqual(events, ["start-first", "start-second", "finish"]);
  assert.throws(() => triggerSystem.emit("unhandled"), /no registered handler/i);
});

test("test-bay manual switch activates the platform and schedules its delayed indicator", () => {
  const { state, messages } = createPlayingState();
  const manual = state.manualSwitch;
  const door = state.timeObjectsById.get("exit-door");
  const platform = state.timeObjectsById.get("delayed-platform");
  const indicator = state.timeObjectsById.get("facility-indicator");
  state.player.x = manual.x + manual.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;

  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(manual.isActive, true);
  assert.equal(platform.isTriggeredActive, true);
  assert.equal(platform.timeline.paused, false);
  assert.equal(door.isPuzzleLocked, true);
  assert.equal(state.colliders.some((collider) => collider.id === door.id), true);
  assert.equal(state.delayedActivation.isPending, true);

  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(manual.isActive, true);
  assert.match(messages.at(-1), /cooling down/i);

  assert.equal(state.delayedActivation.update(1.25), true);
  assert.equal(indicator.triggeredActive, true);
  assert.match(messages.at(-1), /delayed activation complete/i);

  manual.update(0.5);
  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(manual.isActive, false);
  assert.equal(platform.isTriggeredActive, false);
  assert.equal(platform.timeline.paused, true);
  assert.equal(door.isPuzzleLocked, true);
  assert.equal(state.colliders.some((collider) => collider.id === door.id), true);
  assert.equal(indicator.triggeredActive, false);
});

test("test-bay synchronization completes both objectives and unlocks the scheduled exit", () => {
  const { state, timeOffsetSystem, messages } = createPlayingState();
  const manual = state.manualSwitch;
  const platform = state.timeObjectsById.get("delayed-platform");
  const door = state.timeObjectsById.get("exit-door");
  state.player.x = manual.x + manual.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  timeOffsetSystem.update(11.2);
  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(
    platform.timeline.effectiveTime,
    timeOffsetSystem.globalTime + platform.timeline.timeOffset,
  );
  assert.equal(state.score, GAME_CONFIG.hud.scoring.objectivePoints);

  timeOffsetSystem.update(0.2);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });

  assert.equal(door.isScheduledOpen, true);
  assert.equal(state.isPuzzleSynchronizationValid(), false);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 1);
  assert.equal(door.isPuzzleLocked, true);

  state.selectTimeObject(platform);
  for (let step = 0; step < 4; step += 1) {
    state.update(0, { input: createInput(["a"]) });
  }
  assert.equal(platform.timeline.targetOffset, 1);
  timeOffsetSystem.update(0.2);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });

  assert.equal(platform.y, GAME_CONFIG.puzzles.testBay.platformTargetY);
  assert.equal(state.isPuzzleSynchronizationValid(), true);
  assert.deepEqual(
    state.puzzleSystem.getStatus().objectives.map(({ isComplete }) => isComplete),
    [true, true],
  );
  assert.equal(door.isPuzzleLocked, false);
  const scoring = GAME_CONFIG.hud.scoring;
  const expectedTimeBonus = Math.floor(
    Math.max(0, scoring.timeBonusParSeconds - state.elapsedTime) *
      scoring.timeBonusPointsPerSecond,
  );
  assert.equal(
    state.score,
    scoring.objectivePoints * 2 + scoring.completionBonus + expectedTimeBonus,
  );
  assert.equal(state.colliders.some((collider) => collider.id === door.id), false);
  assert.ok(messages.some((message) => /synchronization successful.*unlocked/i.test(message)));
});

test("pause freezes the test bay and restart restores the level baseline", () => {
  const hudUpdates = [];
  const hud = {
    update(status) {
      hudUpdates.push(status);
    },
    announce() {},
    show() {},
    hide() {},
  };
  const { state, timeOffsetSystem } = createPlayingState(hud);
  const manual = state.manualSwitch;
  const platform = state.timeObjectsById.get("delayed-platform");
  const door = state.timeObjectsById.get("exit-door");
  state.player.x = manual.x + manual.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(manual.isActive, true);

  state.togglePause();
  const pausedElapsedTime = state.elapsedTime;
  const pausedGlobalTime = timeOffsetSystem.globalTime;
  state.update(1, { input: createInput(["e"]) });
  assert.equal(state.elapsedTime, pausedElapsedTime);
  assert.equal(timeOffsetSystem.globalTime, pausedGlobalTime);
  assert.equal(manual.isActive, true);
  assert.equal(state.isPaused, true);

  timeOffsetSystem.setOffset(door.id, -3, { duration: 0 });
  state.elapsedTime = 42;
  state.score = 999;
  state.player.x = 700;
  state.restartLevel();

  assert.equal(state.isPaused, false);
  assert.equal(state.elapsedTime, 0);
  assert.equal(state.score, 0);
  assert.equal(timeOffsetSystem.globalTime, 0);
  assert.equal(state.player.x, GAME_CONFIG.player.startX);
  assert.equal(state.player.respawnCount, 0);
  assert.equal(manual.isActive, false);
  assert.equal(platform.isTriggeredActive, false);
  assert.equal(platform.timeline.paused, true);
  assert.equal(door.isPuzzleLocked, true);
  assert.equal(door.timeline.targetOffset, GAME_CONFIG.timeObjects.doorTimeOffset);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 0);
  assert.equal(hudUpdates.at(-1).isPaused, false);
  assert.equal(hudUpdates.at(-1).score, 0);
});

test("Time Basics guides all ten objectives, unlocks the exit, completes, and restarts", () => {
  const {
    state,
    timeOffsetSystem,
    levelCompleteScreen,
    levelCompleteCopy,
    getCompletionFocusCount,
  } = createTimeBasicsState();
  const platform = state.timeObjectsById.get("time-basics-platform");
  const door = state.timeObjectsById.get("exit-door");

  assert.equal(state.timeObjects.length, 2);
  assert.equal(state.hazards.length, 0);
  assert.equal(state.pressureSwitch, null);
  assert.equal(state.manualSwitch.isActive, true);
  assert.equal(door.isPuzzleLocked, true);
  state.enter();

  state.update(0.6, { input: createInput([], ["d"]) });
  assert.equal(state.tutorialStep, 1);
  state.update(0.01, { input: createInput([" "]) });
  assert.equal(state.tutorialStep, 1);
  state.update(1.1, { input: createInput() });
  assert.equal(state.tutorialStep, 2);

  state.player.x = 360;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.player.velocityX = 0;
  state.player.velocityY = 0;
  state.player.isGrounded = true;
  state.update(0, { input: createInput() });
  assert.equal(state.tutorialStep, 3);

  assert.equal(state.selectTimeObject(platform), true);
  assert.equal(state.tutorialStep, 4);
  assert.equal(state.adjustSelectedTimeOffset(-1), true);
  assert.equal(state.adjustSelectedTimeOffset(1), true);
  state.confirmSelectedTimeOffset();
  assert.equal(state.tutorialStep, 5);

  timeOffsetSystem.update(0.5);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });
  assert.equal(state.tutorialStep, 6);

  state.update(0, { input: createInput(["e"]) });
  assert.equal(state.manualSwitch.isActive, false);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 0);
  assert.match(state.tutorialMessage.textContent, /press E again/i);
  timeOffsetSystem.update(0.5);
  state.update(0.5, { input: createInput(["e"]) });
  assert.equal(state.manualSwitch.isActive, true);
  assert.equal(state.tutorialStep, 7);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 1);

  state.selectTimeObject(platform);
  state.adjustSelectedTimeOffset(1);
  state.confirmSelectedTimeOffset();
  timeOffsetSystem.update(1.15);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });
  assert.equal(state.puzzleSystem.getStatus().isComplete, true);
  assert.equal(door.isPuzzleLocked, false);
  assert.equal(door.triggeredOpen, true);
  assert.equal(state.tutorialStep, 8);

  state.update(0, { input: createInput() });
  assert.equal(state.tutorialStep, 8);
  state.player.x = GAME_CONFIG.levels.timeBasics.door.x - state.player.width;
  state.update(0, { input: createInput() });
  assert.equal(state.tutorialStep, 9);
  state.player.x = GAME_CONFIG.player.maxX - state.player.width;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0, { input: createInput() });
  assert.equal(state.isLevelComplete, true);
  assert.equal(levelCompleteScreen.hidden, false);
  assert.equal(levelCompleteCopy.title.textContent, "TIME BASICS COMPLETE");
  assert.equal(getCompletionFocusCount(), 1);

  state.restartLevel();
  assert.equal(state.isLevelComplete, false);
  assert.equal(levelCompleteScreen.hidden, true);
  assert.equal(state.tutorialStep, 0);
  assert.equal(state.player.x, GAME_CONFIG.player.startX);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 0);
  assert.equal(state.manualSwitch.isActive, true);
  assert.equal(door.isPuzzleLocked, true);
  assert.equal(timeOffsetSystem.globalTime, 0);
});

test("Level 2 completes two distinct sync conditions and keeps the exit gated", () => {
  const {
    state,
    timeOffsetSystem,
    levelCompleteScreen,
    levelCompleteCopy,
  } = createSynchronizationState();
  const [platformA, platformB] = GAME_CONFIG.levels.synchronization.platforms.map(
    ({ id }) => state.timeObjectsById.get(id),
  );
  const door = state.timeObjectsById.get("sync-exit-door");

  assert.equal(state.timeObjects.length, 4);
  assert.equal(state.hazards.length, 1);
  assert.equal(platformA.isTriggeredActive, false);
  assert.equal(platformB.isTriggeredActive, true);
  assert.equal(door.isPuzzleLocked, true);
  state.enter();
  assert.match(state.tutorialMessage.textContent, /Level 2.*timed exit/i);
  state.player.x = GAME_CONFIG.levels.synchronization.exitTrigger.x;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0, { input: createInput() });
  assert.equal(state.isLevelComplete, false);

  const manual = state.manualSwitch;
  state.player.x = manual.x + manual.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(platformA.isTriggeredActive, true);

  timeOffsetSystem.setOffset(platformA.id, 0, { duration: 0 });
  platformA.update();
  timeOffsetSystem.update(2.7);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });

  assert.equal(platformA.y, GAME_CONFIG.levels.synchronization.puzzle.platformTargetY);
  assert.equal(door.isScheduledOpen, true);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 1);
  assert.equal(door.isPuzzleLocked, true);
  assert.match(state.tutorialMessage.textContent, /Align Platform B to A/i);

  timeOffsetSystem.setOffset(platformB.id, 0, { duration: 0 });
  platformB.update();
  state.updateTimeObjects();
  state.update(0, { input: createInput() });
  assert.equal(platformB.y, GAME_CONFIG.levels.synchronization.puzzle.platformTargetY);
  assert.equal(state.puzzleSystem.getStatus().isComplete, true);
  assert.equal(door.isPuzzleLocked, false);
  assert.equal(door.triggeredOpen, true);

  state.player.x = GAME_CONFIG.levels.synchronization.exitTrigger.x;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0, { input: createInput() });
  assert.equal(state.isLevelComplete, true);
  assert.equal(levelCompleteScreen.hidden, false);
  assert.equal(levelCompleteCopy.title.textContent, "SYNCHRONIZATION COMPLETE");
  assert.match(levelCompleteCopy.message.textContent, /aligned both platforms/i);

  state.restartLevel();
  assert.equal(state.isLevelComplete, false);
  assert.equal(levelCompleteScreen.hidden, true);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 0);
  assert.equal(platformA.isTriggeredActive, false);
  assert.equal(platformB.isTriggeredActive, true);
  assert.equal(door.isPuzzleLocked, true);
  assert.equal(timeOffsetSystem.globalTime, 0);
});

test("Level 2 hazard warning is avoidable and contact resets both sync objectives", () => {
  const { state, timeOffsetSystem } = createSynchronizationState();
  const hazard = state.hazards[0];
  const platformA = state.timeObjectsById.get("sync-platform-a");
  const platformB = state.timeObjectsById.get("sync-platform-b");
  const door = state.timeObjectsById.get("sync-exit-door");

  timeOffsetSystem.setOffset(hazard.id, 1.7, { duration: 0 });
  hazard.update();
  assert.equal(hazard.isWarning, true);
  assert.equal(hazard.isDangerous, false);

  timeOffsetSystem.setOffset(hazard.id, 2.5, { duration: 0 });
  hazard.update();
  assert.equal(hazard.isDangerous, true);
  state.player.x = hazard.x;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0, { input: createInput() });

  assert.equal(state.player.respawnCount, 1);
  assert.equal(state.player.x, GAME_CONFIG.player.startX);
  assert.equal(state.hazardFailureFeedbackTime, GAME_CONFIG.hazards.failureFeedbackDuration);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 0);
  assert.equal(platformA.isTriggeredActive, false);
  assert.equal(platformB.isTriggeredActive, true);
  assert.equal(door.isPuzzleLocked, true);
  assert.equal(timeOffsetSystem.getObject(hazard.id).timeOffset, -0.5);
});

test("Level 3 requires the ordered switches and synchronizes all three bridges", () => {
  const { state, timeOffsetSystem, levelCompleteCopy } = createLevelState(
    GAME_CONFIG.levels.sequenceVault,
  );
  const platforms = GAME_CONFIG.levels.sequenceVault.platforms.map(
    ({ id }) => state.timeObjectsById.get(id),
  );
  const switches = state.manualSwitches;
  state.enter();

  pressLevelSwitch(state, switches[1]);
  assert.equal(state.switchSequence.currentStep, 0);
  assert.equal(switches[1].isActive, false);

  pressLevelSwitch(state, switches[0]);
  assert.equal(state.switchSequence.currentStep, 1);
  assert.equal(platforms[0].isTriggeredActive, false);
  state.update(0.5, { input: createInput() });
  assert.equal(platforms[0].isTriggeredActive, true);

  pressLevelSwitch(state, switches[1]);
  state.update(0.7, { input: createInput() });
  pressLevelSwitch(state, switches[2]);
  state.update(0.9, { input: createInput() });
  assert.equal(state.switchSequence.isComplete, true);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 1);
  assert.equal(state.timeObjectsById.get("sequence-exit").isPuzzleLocked, true);
  assert.ok(platforms.every(({ isTriggeredActive }) => isTriggeredActive));

  for (const platform of platforms) {
    timeOffsetSystem.setOffset(platform.id, 0, { duration: 0 });
    platform.update();
  }
  timeOffsetSystem.update(2.4);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });
  assert.equal(state.puzzleSystem.getStatus().isComplete, true);
  assert.equal(state.timeObjectsById.get("sequence-exit").isPuzzleLocked, false);

  state.player.x = GAME_CONFIG.levels.sequenceVault.exitTrigger.x;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0, { input: createInput() });
  assert.equal(state.isLevelComplete, true);
  assert.equal(levelCompleteCopy.title.textContent, "THREE STREAMS ALIGNED");
});

test("Level 4 independently validates both timed routes and resets hazards", () => {
  const { state, timeOffsetSystem } = createLevelState(
    GAME_CONFIG.levels.hazardFoundry,
  );
  const platformA = state.timeObjectsById.get("foundry-platform-a");
  const platformB = state.timeObjectsById.get("foundry-platform-b");
  const relayDoor = state.timeObjectsById.get("foundry-relay-door");
  const exitDoor = state.timeObjectsById.get("foundry-exit");
  state.enter();

  assert.equal(state.hazards.length, 2);
  assert.notEqual(state.hazards[0].id, state.hazards[1].id);
  pressLevelSwitch(state, state.manualSwitches[0]);
  pressLevelSwitch(state, state.manualSwitches[1]);
  assert.equal(platformA.isTriggeredActive, true);
  assert.equal(platformB.isTriggeredActive, true);
  state.player.x = GAME_CONFIG.player.startX;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.player.velocityX = 0;
  state.player.velocityY = 0;
  state.player.isGrounded = true;

  timeOffsetSystem.setOffset(platformA.id, 0, { duration: 0 });
  timeOffsetSystem.setOffset(platformB.id, 0, { duration: 0 });
  platformA.update();
  platformB.update();
  assert.equal(platformB.timeline.timeOffset, 0);
  assert.equal(platformB.timeline.paused, false);
  timeOffsetSystem.update(2.4);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });
  assert.equal(platformB.y, 440);
  assert.equal(exitDoor.isScheduledOpen, true);
  assert.equal(state.isPuzzleSynchronizationValid(), true);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 1);
  assert.equal(exitDoor.isPuzzleLocked, true);

  timeOffsetSystem.update(0.8);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });
  assert.equal(platformA.y, 428);
  assert.equal(relayDoor.isScheduledOpen, true);
  assert.equal(state.puzzleSystem.getStatus().isComplete, true);
  assert.equal(exitDoor.isPuzzleLocked, false);

  state.restartLevel();
  assert.equal(state.puzzleSystem.getStatus().completedCount, 0);
  assert.equal(platformA.isTriggeredActive, false);
  assert.equal(platformB.isTriggeredActive, false);
  assert.equal(exitDoor.isPuzzleLocked, true);
  assert.equal(timeOffsetSystem.globalTime, 0);
});

test("Level 5 gates final synchronization behind the ordered multi-step sequence", () => {
  const { state, timeOffsetSystem, levelCompleteCopy } = createLevelState(
    GAME_CONFIG.levels.masterOfTime,
  );
  const platforms = GAME_CONFIG.levels.masterOfTime.platforms.map(
    ({ id }) => state.timeObjectsById.get(id),
  );
  state.enter();

  pressLevelSwitch(state, state.manualSwitches[1]);
  assert.equal(state.switchSequence.currentStep, 0);
  pressLevelSwitch(state, state.manualSwitches[0]);
  state.update(0.5, { input: createInput() });
  pressLevelSwitch(state, state.manualSwitches[1]);
  state.update(0.8, { input: createInput() });
  pressLevelSwitch(state, state.manualSwitches[2]);
  state.update(1.1, { input: createInput() });
  assert.equal(state.puzzleSystem.getStatus().completedCount, 1);

  for (const platform of platforms) {
    timeOffsetSystem.setOffset(platform.id, 0, { duration: 0 });
    platform.update();
  }
  timeOffsetSystem.update(2.4);
  state.updateTimeObjects();
  state.update(0, { input: createInput() });
  assert.equal(state.puzzleSystem.getStatus().completedCount, 2);
  assert.equal(state.timeObjectsById.get("master-final-exit").isPuzzleLocked, true);
  state.update(0, { input: createInput() });
  assert.equal(state.puzzleSystem.getStatus().isComplete, true);
  assert.equal(state.timeObjectsById.get("master-final-exit").isPuzzleLocked, false);

  state.player.x = GAME_CONFIG.levels.masterOfTime.exitTrigger.x;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0, { input: createInput() });
  assert.equal(state.isLevelComplete, true);
  assert.equal(levelCompleteCopy.title.textContent, "MASTER OF TIME");
});

test("active hazard contact safely recalls the player and resets the puzzle for recovery", () => {
  const { state, messages, timeOffsetSystem } = createPlayingState();
  const hazard = state.hazards[0];
  const platform = state.timeObjectsById.get("delayed-platform");
  const door = state.timeObjectsById.get("exit-door");
  const indicator = state.timeObjectsById.get("facility-indicator");
  state.player.x = state.manualSwitch.x + state.manualSwitch.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(platform.isTriggeredActive, true);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 1);
  assert.equal(state.delayedActivation.isPending, true);

  timeOffsetSystem.setOffset(
    hazard.id,
    hazard.activationDelay - hazard.warningDuration,
    { duration: 0 },
  );
  hazard.update();
  state.player.x = hazard.x;
  state.player.y = hazard.y;
  state.update(0, { input: createInput() });
  assert.equal(hazard.isWarning, true);
  assert.equal(state.player.respawnCount, 0);

  state.pressureSwitch.setActive(true);
  state.triggerSystem.emit(state.pressureSwitch.id, { active: true });
  assert.equal(state.pressureSwitch.isActive, true);
  assert.equal(platform.timeline.paused, true);
  assert.equal(state.objectiveTrigger.isComplete, true);

  timeOffsetSystem.setOffset(hazard.id, hazard.activationDelay, { duration: 0 });
  hazard.update();
  state.player.x = hazard.x;
  state.player.y = hazard.y;
  state.update(0, { input: createInput() });

  assert.equal(state.player.respawnCount, 1);
  assert.equal(state.player.x, GAME_CONFIG.player.startX);
  assert.equal(state.hazardFailureFeedbackTime, GAME_CONFIG.hazards.failureFeedbackDuration);
  assert.equal(state.hazardRecoveryTime, GAME_CONFIG.hazards.recoveryDuration);
  assert.equal(state.manualSwitch.isActive, false);
  assert.equal(state.manualSwitch.cooldownRemaining, 0);
  assert.equal(state.pressureSwitch.isActive, false);
  assert.equal(platform.isTriggeredActive, false);
  assert.equal(platform.timeline.paused, true);
  assert.equal(platform.timeline.targetOffset, GAME_CONFIG.timeObjects.platformOffsets[1]);
  assert.equal(state.delayedActivation.isPending, false);
  assert.equal(indicator.triggeredActive, false);
  assert.equal(state.objectiveTrigger.isComplete, false);
  assert.equal(state.puzzleSystem.getStatus().completedCount, 0);
  assert.equal(door.isPuzzleLocked, true);
  assert.equal(door.timeline.targetOffset, GAME_CONFIG.timeObjects.doorTimeOffset);
  assert.equal(state.colliders.some((collider) => collider.id === door.id), true);
  assert.ok(messages.some((message) => /safe respawn.*puzzle objectives reset/i.test(message)));

  state.player.x = hazard.x;
  state.player.y = hazard.y;
  state.update(0.01, { input: createInput() });
  assert.equal(state.player.respawnCount, 1);
});

test("turning the manual switch off cancels its pending delayed indicator", () => {
  const { state } = createPlayingState();
  const manual = state.manualSwitch;
  const indicator = state.timeObjectsById.get("facility-indicator");
  state.player.x = manual.x + manual.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;

  state.update(0.01, { input: createInput(["e"]) });
  assert.equal(state.delayedActivation.isPending, true);
  state.update(0.5, { input: createInput() });
  state.update(0.01, { input: createInput(["e"]) });

  assert.equal(manual.isActive, false);
  assert.equal(state.delayedActivation.isPending, false);
  assert.equal(state.delayedActivation.update(2), false);
  assert.equal(indicator.triggeredActive, false);
});

test("pressure switch pauses and resumes its configured platform and completes the objective", () => {
  const { state, messages } = createPlayingState();
  const manual = state.manualSwitch;
  const pressure = state.pressureSwitch;
  const platform = state.timeObjectsById.get("delayed-platform");
  state.player.x = manual.x + manual.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0.01, { input: createInput(["e"]) });

  state.player.x = pressure.x + pressure.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;
  state.update(0.01, { input: createInput() });

  assert.equal(pressure.isActive, true);
  assert.equal(platform.timeline.paused, true);
  assert.equal(state.objectiveTrigger.isComplete, true);
  assert.ok(messages.some((message) => /dual-switch circuit conditions met/i.test(message)));

  const heldPlatformY = platform.y;
  platform.reset();
  assert.equal(platform.timeline.paused, true);
  assert.equal(platform.y, heldPlatformY);

  state.player.x = 100;
  state.update(0.01, { input: createInput() });
  assert.equal(pressure.isActive, false);
  assert.equal(platform.timeline.paused, false);
});

test("nearby manual switch shows a prompt and announces only on proximity entry", () => {
  const { state, messages } = createPlayingState();
  const manual = state.manualSwitch;
  state.player.x = manual.x + manual.width / 2 - state.player.width / 2;
  state.player.y = GAME_CONFIG.player.floorY - state.player.height;

  state.update(0.01, { input: createInput() });
  assert.equal(state.manualSwitchProximity.isInside, true);
  assert.match(messages.at(-1), /press e to toggle/i);
  state.update(0.01, { input: createInput() });
  assert.equal(messages.filter((message) => /press e to toggle/i.test(message)).length, 1);

  const labels = [];
  state.render({
    drawRectangle() {},
    drawCircle() {},
    drawLine() {},
    drawText(text) {
      labels.push(text);
    },
  });
  assert.ok(labels.some((label) => label === "E / ACTIVATE"));
});

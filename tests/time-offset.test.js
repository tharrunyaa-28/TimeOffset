import assert from "node:assert/strict";
import test from "node:test";
import { Game } from "../src/game.js";
import { TimeOffsetSystem } from "../src/systems/time-offset-system.js";
import {
  drawTimeOffsetDemo,
  registerTimeOffsetDemo,
  TIME_OFFSET_DEMO_STREAMS,
} from "../src/systems/time-offset-demo.js";

test("effective timelines use independent offsets, base timelines, and speeds", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("advanced", { baseTimeline: 5, timeOffset: -2 });
  system.registerObject("fast", { baseTimeline: 1, timeOffset: 3, timeSpeed: 2 });

  system.update(4);
  assert.equal(system.getObject("advanced").effectiveTime, 7);
  assert.equal(system.getObject("fast").effectiveTime, 12);

  system.setOffset("advanced", 2, { duration: 0 });
  assert.equal(system.getObject("advanced").effectiveTime, 11);
  assert.equal(system.getObject("fast").effectiveTime, 12);
  assert.equal(system.globalTime, 4);

  const fastBeforeSpeedChange = system.getObject("fast").effectiveTime;
  system.setTimeSpeed("fast", 3);
  assert.equal(system.getObject("fast").effectiveTime, fastBeforeSpeedChange);
  system.update(1);
  assert.equal(system.getObject("fast").effectiveTime, 15);
});

test("offset changes transition smoothly and support signed large changes", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("stream");
  system.update(0.5);

  const firstTransition = system.setOffset("stream", 60);
  assert.equal(firstTransition.timeOffset, 0);
  assert.equal(firstTransition.targetOffset, 60);
  assert.equal(firstTransition.isTransitioning, true);

  system.update(2);
  assert.equal(system.getObject("stream").timeOffset, 12);
  assert.equal(system.getObject("stream").effectiveTime, 14.5);

  system.setOffset("stream", -60);
  system.update(6);
  assert.equal(system.getObject("stream").timeOffset, -24);
  assert.equal(system.getObject("stream").targetOffset, -60);

  system.setOffset("stream", 0, { duration: 0 });
  assert.equal(system.getObject("stream").timeOffset, 0);
  assert.equal(system.getObject("stream").isTransitioning, false);
  assert.equal(system.getObject("stream").state, "synchronized");
});

test("paused timelines remain fixed and queue offset changes until resumed", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("paused", { timeOffset: 1, timeSpeed: 1.5 });
  system.update(2);
  assert.equal(system.getObject("paused").effectiveTime, 4);

  assert.equal(system.pause("paused"), true);
  system.update(5);
  system.setOffset("paused", -3);
  assert.equal(system.getObject("paused").effectiveTime, 4);
  assert.equal(system.getObject("paused").timeOffset, 1);
  assert.equal(system.getObject("paused").targetOffset, -3);
  assert.equal(system.getObject("paused").state, "paused");

  system.setTimeSpeed("paused", 2);
  system.resume("paused");
  system.update(1 / 3);
  const resumed = system.getObject("paused");
  assert.equal(resumed.timeSpeed, 2);
  assert.equal(resumed.timeOffset, -1);
  assert.ok(Math.abs(resumed.effectiveTime - 8 / 3) < 1e-9);
});

test("local timelines can re-anchor to the shared clock before resuming", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("reanchored", { timeOffset: 2 });
  system.update(10);
  system.pause("reanchored");

  system.reanchorLocalTimeToGlobal("reanchored");
  assert.equal(system.getObject("reanchored").effectiveTime, 12);
  assert.equal(system.getObject("reanchored").paused, true);

  system.resume("reanchored");
  system.update(1);
  assert.equal(system.getObject("reanchored").effectiveTime, 13);
});

test("reset restores original speed and offset without a timeline jump", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("resettable", {
    baseTimeline: 3,
    timeOffset: 2,
    timeSpeed: 1.5,
  });
  system.update(2);
  system.setOffset("resettable", 4, { duration: 0 });
  system.setTimeSpeed("resettable", 2);
  const beforeReset = system.getObject("resettable").effectiveTime;

  system.reset("resettable", { duration: 0.5 });
  const atReset = system.getObject("resettable");
  assert.equal(atReset.effectiveTime, beforeReset);
  assert.equal(atReset.isTransitioning, true);
  assert.equal(atReset.timeSpeed, 1.5);
  assert.equal(atReset.targetOffset, 2);

  system.update(0.5);
  const reset = system.getObject("resettable");
  assert.equal(reset.timeOffset, 2);
  assert.equal(reset.effectiveTime, 8.75);
});

test("resetAll restarts the shared clock and restores every object's base timeline", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("advanced", {
    baseTimeline: 3,
    timeOffset: -2,
    timeSpeed: 1.5,
  });
  system.registerObject("paused", {
    baseTimeline: 1,
    timeOffset: 4,
  });
  system.update(5);
  system.setOffset("advanced", 8, { duration: 1 });
  system.pause("paused");
  system.setOffset("paused", -6);

  assert.equal(system.resetAll(), 0);
  assert.deepEqual(
    system.getObjects().map(({ effectiveTime, timeOffset, timeSpeed, paused, isTransitioning }) => ({
      effectiveTime,
      timeOffset,
      timeSpeed,
      paused,
      isTransitioning,
    })),
    [
      { effectiveTime: 1, timeOffset: -2, timeSpeed: 1.5, paused: false, isTransitioning: false },
      { effectiveTime: 5, timeOffset: 4, timeSpeed: 1, paused: false, isTransitioning: false },
    ],
  );
});

test("synchronization aligns effective times without changing global time", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("first");
  system.registerObject("second", { timeOffset: -4 });
  system.update(2);

  const globalTime = system.globalTime;
  const commonTime = system.synchronize(["first", "second"], { duration: 0.5 });
  assert.equal(commonTime, 2);
  assert.equal(system.globalTime, globalTime);
  assert.equal(system.getObject("first").effectiveTime, 2);

  system.update(0.5);
  assert.equal(system.getObject("first").effectiveTime, 2.5);
  assert.equal(system.getObject("second").effectiveTime, 2.5);
  assert.equal(system.getObject("second").state, "synchronized");
});

test("invalid registrations, offsets, and synchronization requests fail explicitly", () => {
  const system = new TimeOffsetSystem();
  system.registerObject("valid");

  assert.throws(() => system.registerObject("valid"), /already registered/);
  assert.throws(() => system.registerObject(""), /unique ID/);
  assert.throws(() => system.registerObject("invalid", { timeSpeed: 0 }), /positive number/);
  assert.throws(() => system.setOffset("valid", Number.NaN), /finite number/);
  assert.throws(() => system.update(-1), /non-negative number/);
  assert.throws(() => system.synchronize(["valid", "missing"]), /not registered/);
  assert.throws(() => system.synchronize(["valid", "valid"]), /unique object IDs/);
});

test("demo streams render distinct signed-offset states and moving markers", () => {
  const system = new TimeOffsetSystem();
  registerTimeOffsetDemo(system);
  system.update(1);

  const labels = [];
  const markerPositions = [];
  const renderer = {
    drawRectangle() {},
    drawText(text) {
      labels.push(text);
    },
    drawLine() {},
    drawCircle(x) {
      markerPositions.push(x);
    },
  };
  drawTimeOffsetDemo(renderer, system);

  assert.deepEqual(
    TIME_OFFSET_DEMO_STREAMS.map(({ id }) => system.getObject(id).state),
    ["advanced", "synchronized", "delayed"],
  );
  assert.ok(labels.includes("ADVANCED -2.0s"));
  assert.ok(labels.includes("SYNCHRONIZED +0.0s"));
  assert.ok(labels.includes("DELAYED +2.0s"));
  assert.equal(new Set(markerPositions).size, TIME_OFFSET_DEMO_STREAMS.length);
});

test("Game starts the shared time clock only while playing and exposes it to states", () => {
  const eventTarget = {
    addEventListener() {},
    removeEventListener() {},
  };
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: eventTarget,
  });
  let game;
  try {
    game = new Game({
      canvas: eventTarget,
      startButton: {},
      instructionsButton: {},
      instructionsScreen: {},
      instructionsBackButton: {},
      titleScreen: {},
      playingScreen: {},
      playingBackButton: {},
      status: {},
      timeControlPanel: {
        update() {},
        announce() {},
        hide() {},
      },
    });
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      delete globalThis.window;
    }
  }
  let observedContext;
  game.stateManager.update = (deltaTime, context) => {
    observedContext = context;
  };

  game.update(0.25);

  assert.equal(game.timeOffsetSystem.globalTime, 0);
  game.stateManager.currentName = "playing";
  game.update(0.25);

  assert.equal(game.timeOffsetSystem.globalTime, 0.25);
  assert.equal(game.stateContext.timeOffsetSystem, game.timeOffsetSystem);
  assert.equal(observedContext.deltaTime, 0.25);
  assert.equal(observedContext.timeOffsetSystem, game.timeOffsetSystem);

  let objectUpdates = 0;
  game.playingState = {
    isPaused: true,
    updateTimeObjects() {
      objectUpdates += 1;
    },
  };
  game.update(0.25);
  assert.equal(game.timeOffsetSystem.globalTime, 0.25);
  assert.equal(objectUpdates, 0);

  game.playingState.isPaused = false;
  game.update(0.25);
  assert.equal(game.timeOffsetSystem.globalTime, 0.5);
  assert.equal(objectUpdates, 1);
  assert.deepEqual(
    TIME_OFFSET_DEMO_STREAMS.map(({ id }) => game.timeOffsetSystem.getObject(id).timeOffset),
    [-2, 0, 2],
  );

  const synchronizationClock = new TimeOffsetSystem();
  let synchronizationObjectUpdates = 0;
  game.synchronizationState = {
    isPaused: false,
    isLevelComplete: false,
    timeOffsetSystem: synchronizationClock,
    updateTimeObjects() {
      synchronizationObjectUpdates += 1;
    },
  };
  game.levelStates.set("synchronization", game.synchronizationState);
  game.stateManager.currentName = "synchronization";
  game.update(0.25);
  assert.equal(synchronizationClock.globalTime, 0.25);
  assert.equal(game.timeOffsetSystem.globalTime, 0.5);
  assert.equal(game.stateContext.timeOffsetSystem, synchronizationClock);
  assert.equal(synchronizationObjectUpdates, 1);
});

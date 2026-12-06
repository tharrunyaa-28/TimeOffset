import assert from "node:assert/strict";
import test from "node:test";
import { Player } from "../src/entities/player.js";
import { TimeControlledLight } from "../src/entities/time-controlled-light.js";
import { TimeDoor } from "../src/entities/time-door.js";
import { TimeMovingObstacle } from "../src/entities/time-moving-obstacle.js";
import { TimePlatform } from "../src/entities/time-platform.js";
import { TimeSwitch } from "../src/entities/time-switch.js";
import { PhysicsSystem } from "../src/systems/physics-system.js";
import { TimeOffsetSystem } from "../src/systems/time-offset-system.js";
import { isActiveDuringCycle, getPingPongProgress } from "../src/utils/time-patterns.js";
import { PlayingState } from "../src/states/playing-state.js";

function createTestRenderer() {
  const labels = [];
  return {
    labels,
    drawRectangle() {},
    drawCircle() {},
    drawLine() {},
    drawText(text) {
      labels.push(text);
    },
  };
}

test("timeline patterns repeat predictably and handle negative effective time", () => {
  assert.equal(getPingPongProgress(0, 2, 0.5), 0);
  assert.equal(getPingPongProgress(1, 2, 0.5), 0.5);
  assert.equal(getPingPongProgress(2.25, 2, 0.5), 1);
  assert.equal(getPingPongProgress(4.5, 2, 0.5), 0);
  assert.equal(getPingPongProgress(-0.5, 2, 0.5), 0);
  assert.equal(isActiveDuringCycle(1.9, 2, 2, 1), false);
  assert.equal(isActiveDuringCycle(2, 2, 2, 1), true);
  assert.equal(isActiveDuringCycle(3.9, 2, 2, 1), true);
  assert.equal(isActiveDuringCycle(4, 2, 2, 1), false);
  assert.equal(isActiveDuringCycle(5, 2, 2, 1), true);
});

test("time platforms derive independent positions and keep support colliders in sync", () => {
  const system = new TimeOffsetSystem();
  const settings = {
    timeOffsetSystem: system,
    y: 100,
    width: 80,
    height: 12,
    axis: "y",
    movementDistance: 40,
    movementDuration: 2,
    waitingDuration: 0,
  };
  const platform = new TimePlatform({
    ...settings,
    id: "moving-platform",
    x: 100,
    supports: [
      { id: "left-support", offsetX: 4, offsetY: 12, width: 10, height: 20 },
    ],
  });
  const independent = new TimePlatform({
    ...settings,
    id: "independent-platform",
    x: 300,
  });

  system.update(1);
  platform.update();
  independent.update();
  assert.equal(platform.y, 120);
  assert.equal(platform.collider.previousY, 100);
  assert.equal(platform.supports[0].y, 132);
  assert.equal(platform.supports[0].previousY, 112);

  system.setOffset("moving-platform", 1, { duration: 0.5 });
  system.update(0.25);
  platform.update();
  independent.update();
  assert.equal(platform.y, 135);
  assert.equal(platform.collider.previousY, 120);
  assert.equal(independent.y, 125);
  assert.equal(platform.timeState, "delayed");

  const colliders = [];
  platform.addCollidersTo(colliders);
  assert.deepEqual(colliders.map(({ id }) => id), ["moving-platform", "left-support"]);
  assert.equal(colliders[0], platform.collider);
  assert.equal(colliders[1], platform.supports[0]);
  const renderer = createTestRenderer();
  platform.render(renderer, "TEST PLATFORM");
  assert.ok(renderer.labels.some((label) => label.startsWith("TEST PLATFORM / DELAYED")));

  platform.reset({ duration: 0 });
  assert.equal(platform.timeState, "synchronized");
  assert.equal(platform.timeOffsetSystem.getObject(platform.id).timeOffset, 0);
  assert.equal(platform.y, 125);
});

test("physics carries a grounded player with a moving time platform", () => {
  const system = new TimeOffsetSystem();
  const platform = new TimePlatform({
    id: "carrier",
    timeOffsetSystem: system,
    x: 80,
    y: 200,
    width: 100,
    height: 12,
    axis: "y",
    movementDistance: 20,
    movementDuration: 2,
  });
  system.update(1);
  platform.update();
  const player = new Player();
  player.x = 100;
  player.y = platform.y - player.height;
  player.isGrounded = true;
  player.groundPlatformId = platform.id;

  system.update(0.2);
  platform.update();
  new PhysicsSystem().update(
    player,
    0.2,
    { direction: 0, jumpPressed: false },
    [platform.collider],
  );

  assert.ok(Math.abs(player.y + player.height - platform.y) < 1e-9);
  assert.equal(player.isGrounded, true);
  assert.equal(player.groundPlatformId, platform.id);
});

test("time doors open and close on their own effective timeline and collider state", () => {
  const system = new TimeOffsetSystem();
  const door = new TimeDoor({
    id: "timed-door",
    timeOffsetSystem: system,
    timeOffset: 1,
    x: 200,
    y: 100,
    width: 80,
    height: 120,
    activationDelay: 2,
    activationDuration: 2,
    deactivationDelay: 1,
  });
  const colliders = [];

  assert.equal(door.isOpen, false);
  door.addCollidersTo(colliders);
  assert.equal(colliders.length, 1);

  system.update(1);
  door.update();
  assert.equal(door.isOpen, true);
  colliders.length = 0;
  door.addCollidersTo(colliders);
  assert.equal(colliders.length, 0);

  system.update(2);
  door.update();
  assert.equal(door.isOpen, false);
  colliders.length = 0;
  door.addCollidersTo(colliders);
  assert.equal(colliders[0], door.collider);
  const renderer = createTestRenderer();
  door.render(renderer);
  assert.ok(renderer.labels.some((label) => label.startsWith("TIME DOOR / CLOSED")));
});

test("puzzle-locked doors keep their collider when the independent schedule opens", () => {
  const system = new TimeOffsetSystem();
  const door = new TimeDoor({
    id: "locked-exit",
    timeOffsetSystem: system,
    x: 200,
    y: 100,
    width: 80,
    height: 120,
    activationDelay: 1,
    activationDuration: 2,
    deactivationDelay: 1,
    puzzleLocked: true,
  });
  const colliders = [];

  system.update(1);
  door.update();
  assert.equal(door.isScheduledOpen, true);
  assert.equal(door.isOpen, true);
  door.addCollidersTo(colliders);
  assert.equal(colliders.length, 1);
  const renderer = createTestRenderer();
  door.render(renderer);
  assert.ok(renderer.labels.some((label) => label.startsWith("EXIT LOCKED / DOOR READY")));

  door.setPuzzleLocked(false);
  colliders.length = 0;
  door.addCollidersTo(colliders);
  assert.equal(colliders.length, 0);
});

test("inactive platforms compose activation and pressure-pause states without resuming early", () => {
  const system = new TimeOffsetSystem();
  const platform = new TimePlatform({
    id: "switch-platform",
    timeOffsetSystem: system,
    x: 100,
    y: 200,
    width: 80,
    height: 12,
    movementDistance: -30,
    movementDuration: 2,
    startActivated: false,
  });

  assert.equal(platform.timeline.paused, true);
  platform.setMotionPaused(true);
  platform.setTriggeredActive(true);
  assert.equal(platform.timeline.paused, true);
  platform.setMotionPaused(false);
  assert.equal(platform.timeline.paused, false);
  system.update(1);
  platform.update();
  assert.equal(platform.y, 185);

  platform.setTriggeredActive(false);
  assert.equal(platform.timeline.paused, true);
  system.update(1);
  platform.update();
  assert.equal(platform.y, 185);
  platform.setMotionPaused(true);
  platform.setTriggeredActive(true);
  assert.equal(platform.timeline.paused, true);
});

test("moving obstacles expose swept barrier colliders at their rendered position", () => {
  const system = new TimeOffsetSystem();
  const obstacle = new TimeMovingObstacle({
    id: "obstacle",
    timeOffsetSystem: system,
    x: 100,
    y: 200,
    width: 36,
    height: 16,
    movementDistance: 80,
    movementDuration: 2,
  });
  system.update(1);
  obstacle.update();

  assert.equal(obstacle.x, 140);
  assert.equal(obstacle.collider.kind, "barrier");
  assert.equal(obstacle.collider.previousX, 100);
  assert.equal(obstacle.collider.x, obstacle.x);
  const colliders = [];
  obstacle.addCollidersTo(colliders);
  assert.equal(colliders[0], obstacle.collider);
  const renderer = createTestRenderer();
  obstacle.render(renderer);
  assert.ok(renderer.labels.some((label) => label.startsWith("OBSTACLE / SYNCHRONIZED")));
});

test("timed switches and lights cycle independently and render their state", () => {
  const system = new TimeOffsetSystem();
  const timeSwitch = new TimeSwitch({
    id: "switch",
    timeOffsetSystem: system,
    x: 20,
    y: 30,
    activationDelay: 1,
    activationDuration: 1,
    deactivationDelay: 1,
  });
  const light = new TimeControlledLight({
    id: "light",
    timeOffsetSystem: system,
    timeOffset: 1,
    x: 120,
    y: 30,
    activationDelay: 1,
    activationDuration: 1,
    deactivationDelay: 1,
  });

  assert.equal(timeSwitch.isActive, false);
  assert.equal(light.isActive, true);
  system.update(1);
  timeSwitch.update();
  light.update();
  assert.equal(timeSwitch.isActive, true);
  assert.equal(light.isActive, false);

  const renderer = createTestRenderer();
  timeSwitch.render(renderer);
  light.render(renderer);
  assert.ok(renderer.labels.some((label) => label.startsWith("SWITCH / ACTIVE")));
  assert.ok(renderer.labels.some((label) => label.startsWith("INDICATOR / OFF")));
});

test("invalid object cycles fail before registering timelines", () => {
  const system = new TimeOffsetSystem();
  assert.throws(
    () =>
      new TimeDoor({
        id: "bad-door",
        timeOffsetSystem: system,
        x: 0,
        y: 0,
        width: 80,
        height: 100,
        activationDuration: 0,
      }),
    /activation duration/i,
  );
  assert.throws(
    () =>
      new TimeSwitch({
        id: "bad-switch",
        timeOffsetSystem: system,
        x: 0,
        y: 0,
        activationDuration: 0,
      }),
    /activation duration/i,
  );
  assert.equal(system.getObjects().length, 0);
});

test("playing state replaces static colliders with live time-object colliders", () => {
  const system = new TimeOffsetSystem();
  const state = new PlayingState({
    titleScreen: {},
    playingScreen: {},
    player: new Player(),
    timeOffsetSystem: system,
    timeControlPanel: {
      update() {},
      announce() {},
      hide() {},
    },
  });
  const ids = state.colliders.map(({ id }) => id);
  assert.equal(ids.filter((id) => id === "synchronized-platform").length, 1);
  assert.equal(ids.filter((id) => id === "synchronized-platform-left-support").length, 1);
  assert.equal(ids.filter((id) => id === "exit-door").length, 1);
  assert.equal(new Set(ids).size, ids.length);

  system.update(3);
  state.updateTimeObjects();
  assert.equal(state.timeObjectsById.get("exit-door").isOpen, true);
  assert.equal(state.colliders.some(({ id }) => id === "exit-door"), true);
  assert.ok(state.colliders.some(({ id }) => id === "moving-obstacle"));

  system.update(2.5);
  state.updateTimeObjects();
  assert.equal(state.timeObjectsById.get("exit-door").isOpen, false);
  assert.equal(state.colliders.some(({ id }) => id === "exit-door"), true);
});

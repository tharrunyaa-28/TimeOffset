import assert from "node:assert/strict";
import test from "node:test";
import { Player } from "../src/entities/player.js";
import { TimeControlledObject } from "../src/entities/time-controlled-object.js";
import { TimeControlPanel } from "../src/ui/time-control-panel.js";
import { PlayingState } from "../src/states/playing-state.js";
import { TimeOffsetSystem } from "../src/systems/time-offset-system.js";
import { GAME_CONFIG } from "../src/config.js";

function createElement() {
  return { hidden: true, textContent: "", style: {} };
}

function createPanel() {
  const elements = {
    root: createElement(),
    objectName: createElement(),
    offset: createElement(),
    offsetRange: createElement(),
    effectiveTime: createElement(),
    timeState: createElement(),
    instructions: createElement(),
    announcement: createElement(),
  };
  return {
    elements,
    panel: new TimeControlPanel(elements),
  };
}

function createInput({
  pressed = [],
  down = [],
  pointerPressed = false,
  pointer = { x: 0, y: 0, inside: false },
} = {}) {
  const pressedKeys = new Set(pressed.map((key) => key.toLowerCase()));
  const downKeys = new Set(down.map((key) => key.toLowerCase()));
  return {
    wasKeyPressed(key) {
      return pressedKeys.has(key.toLowerCase());
    },
    isKeyDown(key) {
      return downKeys.has(key.toLowerCase());
    },
    wasPointerPressed() {
      return pointerPressed;
    },
    getPointerPosition() {
      return pointer;
    },
  };
}

function updateState(state, deltaTime, inputOptions) {
  state.update(deltaTime, { input: createInput(inputOptions) });
}

function createPlayingState() {
  const timeOffsetSystem = new TimeOffsetSystem();
  const player = new Player();
  const { panel, elements } = createPanel();
  const state = new PlayingState({
    titleScreen: {},
    playingScreen: {
      focus() {},
      classList: {
        add() {},
        remove() {},
      },
    },
    player,
    timeOffsetSystem,
    timeControlPanel: panel,
  });
  return { state, player, timeOffsetSystem, elements };
}

test("E selects the nearest object and suspends player movement while editing", () => {
  const { state, player, elements } = createPlayingState();
  const startX = player.x;
  updateState(state, 1 / 60, { pressed: ["e"] });

  assert.equal(state.selectedTimeObject.id, "synchronized-platform");
  assert.equal(state.isAdjustingTimeOffset, true);
  assert.equal(player.x, startX);
  assert.equal(elements.root.hidden, false);
  assert.equal(elements.objectName.textContent, "SYNCHRONIZED PLATFORM");
  assert.equal(elements.timeState.textContent, "SYNCHRONIZED");
  assert.match(elements.announcement.textContent, /selected/i);
});

test("E still links the cyan time device when it is closer than a timed object", () => {
  const { state, player } = createPlayingState();
  const device = GAME_CONFIG.interaction.timeControl;
  player.x = device.x - player.width / 2;
  player.y = device.y - player.height / 2;

  updateState(state, 1 / 60, { pressed: ["e"] });

  assert.equal(state.selectedTimeObject, null);
  assert.equal(player.deviceActive, true);
});

test("mouse selection can target visible objects outside player interaction range", () => {
  const { state, player, elements } = createPlayingState();
  const startX = player.x;
  const obstacle = state.timeObjectsById.get("moving-obstacle");
  updateState(
    state,
    1 / 60,
    {
      pointerPressed: true,
      pointer: {
        x: obstacle.x + obstacle.width / 2,
        y: obstacle.y + obstacle.height / 2,
        inside: true,
      },
    },
  );

  assert.equal(state.selectedTimeObject.id, "moving-obstacle");
  assert.equal(state.isAdjustingTimeOffset, true);
  assert.equal(player.x, startX);
  assert.equal(elements.objectName.textContent, "Moving obstacle");
});

test("offset keys step within limits, reset to the original offset, and confirm safely", () => {
  const { state, player, timeOffsetSystem, elements } = createPlayingState();
  const selected = state.timeObjectsById.get("delayed-platform");
  const startX = player.x;
  const startY = player.y;
  state.selectTimeObject(selected);

  updateState(state, 1 / 60, { pressed: ["d"], down: ["d"] });
  assert.equal(selected.timeline.targetOffset, 2.25);
  assert.equal(player.x, startX);

  for (let index = 1; index < 20; index += 1) {
    updateState(state, 1 / 60, { pressed: ["ArrowRight"] });
  }
  assert.equal(selected.timeline.targetOffset, 5);
  assert.equal(
    timeOffsetSystem.getObject("advanced-platform").targetOffset,
    -2,
  );

  updateState(state, 1 / 60, { pressed: ["d"] });
  assert.equal(selected.timeline.targetOffset, 5);
  assert.match(elements.announcement.textContent, /limit/i);

  updateState(state, 1 / 60, { pressed: ["r"] });
  assert.equal(selected.timeline.targetOffset, 2);

  updateState(state, 1 / 60, { pressed: ["a"] });
  assert.equal(selected.timeline.targetOffset, 1.75);
  updateState(state, 1 / 60, { pressed: [" "] });
  assert.equal(state.isAdjustingTimeOffset, false);
  assert.equal(player.y, startY);
  assert.equal(player.isGrounded, true);
  assert.match(elements.instructions.textContent, /CONFIRMED/);

  const confirmedX = player.x;
  updateState(state, 1 / 60, { down: ["d"] });
  assert.ok(player.x > confirmedX);

  updateState(state, 1 / 60, { pressed: ["r"] });
  assert.equal(selected.timeline.targetOffset, 1.75);
});

test("time control panel displays the live timeline, range, and color-coded state", () => {
  const { panel, elements } = createPanel();
  const system = new TimeOffsetSystem();
  const object = new TimeControlledObject({
    id: "panel-object",
    displayName: "Panel object",
    timeOffsetSystem: system,
    timeOffset: -1,
  });

  panel.update(object, true);
  assert.equal(elements.objectName.textContent, "Panel object");
  assert.equal(elements.offset.textContent, "-1.00 s");
  assert.equal(elements.offsetRange.textContent, "-5.00 s to +5.00 s");
  assert.equal(elements.effectiveTime.textContent, "-1.00 s");
  assert.equal(elements.timeState.textContent, "ADVANCED");
  assert.equal(elements.timeState.style.color, "#ac8cff");
  assert.equal(elements.root.hidden, false);

  system.setTimeSpeed("panel-object", 2);
  system.setOffset("panel-object", 0, { duration: 0 });
  object.update();
  panel.update(object, true);
  assert.equal(elements.timeState.textContent, "NORMAL");
  assert.equal(elements.timeState.style.color, "#75e6dc");

  system.setOffset("panel-object", 1, { duration: 0 });
  object.update();
  panel.update(object, true);
  assert.equal(elements.timeState.textContent, "DELAYED");
  assert.equal(elements.timeState.style.color, "#ff9f56");

  system.setTimeSpeed("panel-object", 1);
  system.setOffset("panel-object", 0, { duration: 0 });
  object.update();
  panel.update(object, true);
  assert.equal(elements.timeState.textContent, "SYNCHRONIZED");
  assert.equal(elements.timeState.style.color, "#81e6a3");

  system.pause("panel-object");
  object.update();
  panel.update(object, false);
  assert.equal(elements.timeState.textContent, "PAUSED");
  assert.equal(elements.timeState.style.color, "#899dae");
  assert.match(elements.instructions.textContent, /CLICK AN OBJECT/);
});

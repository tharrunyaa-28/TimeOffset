import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../src/config.js";
import { AssetManager } from "../src/core/asset-manager.js";
import { GameLoop } from "../src/core/game-loop.js";
import { InputManager } from "../src/core/input-manager.js";
import { Renderer } from "../src/core/renderer.js";
import { StateManager } from "../src/core/state-manager.js";
import { Player } from "../src/entities/player.js";
import { resolveHorizontalCollision, resolveVerticalCollision, rectanglesOverlap } from "../src/systems/collision.js";
import { createFacilityColliders } from "../src/systems/facility-collisions.js";
import { PhysicsSystem } from "../src/systems/physics-system.js";
import { drawAdvancedLevelEnvironment } from "../src/systems/advanced-level-environment.js";
import { drawTemporalFacility } from "../src/systems/temporal-facility.js";
import { drawSynchronizationEnvironment } from "../src/systems/synchronization-environment.js";

class TestInput {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
  }

  isKeyDown(key) {
    return this.down.has(key.toLowerCase());
  }

  wasKeyPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  press(key) {
    this.down.add(key.toLowerCase());
    this.pressed.add(key.toLowerCase());
  }

  release(key) {
    this.down.delete(key.toLowerCase());
    this.pressed.delete(key.toLowerCase());
  }

  endFrame() {
    this.pressed.clear();
  }
}

function createPlayerHarness(colliders = createFacilityColliders()) {
  return {
    player: new Player(),
    input: new TestInput(),
    physics: new PhysicsSystem(),
    colliders,
  };
}

test("player movement updates position, facing, and animation state", () => {
  const { player, input, physics, colliders } = createPlayerHarness();
  player.x = 400;
  const startX = player.x;

  input.press("d");
  player.update(0.1, input, physics, colliders);
  assert.ok(player.x > startX);
  assert.ok(player.velocityX > 0 && player.velocityX < GAME_CONFIG.player.moveSpeed);
  assert.equal(player.facing, 1);
  assert.equal(player.state, "walking");

  input.release("d");
  input.press("ArrowLeft");
  player.update(0.2, input, physics, colliders);
  assert.equal(player.facing, -1);
  assert.equal(player.state, "walking");

  input.release("ArrowLeft");
  for (let frame = 0; frame < 20; frame += 1) {
    player.update(0.1, input, physics, colliders);
  }
  assert.ok(Math.abs(player.velocityX) < 1e-8);
  assert.equal(player.state, "idle");
});

test("player jumps once, transitions to falling, and lands on the floor", () => {
  const { player, input, physics, colliders } = createPlayerHarness();
  const floorPosition = player.y;

  input.press(" ");
  player.update(0.1, input, physics, colliders);
  assert.equal(player.isGrounded, false);
  assert.equal(player.state, "jumping");
  assert.ok(player.y < floorPosition);
  input.endFrame();

  for (let frame = 0; frame < 10 && player.state === "jumping"; frame += 1) {
    player.update(0.1, input, physics, colliders);
  }
  assert.equal(player.state, "falling");
  const fallingY = player.y;
  player.update(0.1, input, physics, colliders);
  assert.ok(player.y > fallingY);

  for (let frame = 0; frame < 20 && !player.isGrounded; frame += 1) {
    player.update(0.1, input, physics, colliders);
  }
  assert.equal(player.isGrounded, true);
  assert.equal(player.y, floorPosition);
  assert.equal(player.velocityY, 0);
  assert.equal(player.state, "idle");

  input.press("w");
  player.update(0.1, input, physics, colliders);
  assert.equal(player.state, "jumping");
  input.endFrame();
  input.press("w");
  player.update(0.1, input, physics, colliders);
  assert.equal(player.state, "jumping");
  assert.notEqual(player.velocityY, -GAME_CONFIG.player.jumpVelocity);
});

test("player stays inside horizontal arena boundaries", () => {
  const floor = { id: "test-floor", x: 0, y: 590, width: 1280, height: 130 };
  const { player, input, physics, colliders } = createPlayerHarness([floor]);

  input.press("d");
  for (let frame = 0; frame < 100; frame += 1) {
    player.update(0.1, input, physics, colliders);
  }
  assert.equal(player.x, GAME_CONFIG.player.maxX - player.width);
  assert.equal(player.velocityX, 0);
  assert.equal(player.state, "idle");

  input.release("d");
  input.press("a");
  for (let frame = 0; frame < 100; frame += 1) {
    player.update(0.1, input, physics, colliders);
  }
  assert.equal(player.x, GAME_CONFIG.player.minX);
  assert.equal(player.velocityX, 0);
  assert.equal(player.state, "idle");
});

test("time-device interaction gives range-based temporary feedback", () => {
  const { player, input, physics, colliders } = createPlayerHarness();
  const target = GAME_CONFIG.interaction.timeControl;

  player.x = target.x - player.width / 2;
  assert.equal(player.interactWith(target), true);
  assert.equal(player.deviceActive, true);
  assert.equal(player.interactionMessage, "TIME DEVICE LINKED");
  for (let frame = 0; frame < 15; frame += 1) {
    player.update(0.1, input, physics, colliders);
  }
  assert.equal(player.deviceActive, false);
  assert.equal(player.interactionMessage, "");

  player.x = GAME_CONFIG.player.minX;
  assert.equal(player.interactWith(target), false);
  assert.equal(player.deviceActive, false);
  assert.equal(player.interactionMessage, "NO DEVICE IN RANGE");
  assert.throws(() => player.interactWith({ x: 1, y: 1 }), /target position and non-negative range/);
});

test("player renderer draws character and active interaction cues", () => {
  const { player } = createPlayerHarness();
  const calls = [];
  const renderer = {
    drawRectangle: (...args) => calls.push(["rectangle", ...args]),
    drawCircle: (...args) => calls.push(["circle", ...args]),
    drawLine: (...args) => calls.push(["line", ...args]),
    drawText: (...args) => calls.push(["text", ...args]),
  };

  player.x = GAME_CONFIG.interaction.timeControl.x - player.width / 2;
  player.interactWith(GAME_CONFIG.interaction.timeControl);
  player.render(renderer);
  assert(calls.some(([type]) => type === "rectangle"));
  assert(calls.some(([type]) => type === "circle"));
  assert(calls.some(([type]) => type === "line"));
  assert(calls.some(([, text]) => text === "TIME DEVICE LINKED"));
});

test("reusable collision functions detect overlap and resolve each moving axis", () => {
  const horizontalBody = { x: 10, y: 0, width: 10, height: 10, velocityX: 100 };
  const horizontalCollider = { x: 15, y: 0, width: 10, height: 10 };
  assert.equal(rectanglesOverlap(horizontalBody, horizontalCollider), true);
  assert.equal(
    resolveHorizontalCollision(horizontalBody, horizontalCollider, horizontalCollider, 0),
    "right",
  );
  assert.equal(horizontalBody.x, 5);
  assert.equal(rectanglesOverlap(horizontalBody, horizontalCollider), false);

  const fallingBody = { x: 0, y: 15, width: 10, height: 10, velocityY: 100 };
  const platform = { id: "platform", x: 0, y: 20, width: 20, height: 5 };
  assert.equal(resolveVerticalCollision(fallingBody, platform, platform, 0), "top");
  assert.equal(fallingBody.y, 10);
  assert.equal(fallingBody.isGrounded, true);
  assert.equal(fallingBody.groundPlatformId, "platform");

  const risingBody = { x: 0, y: 18, width: 10, height: 10, velocityY: -100 };
  assert.equal(resolveVerticalCollision(risingBody, platform, platform, 30), "bottom");
  assert.equal(risingBody.y, 25);
  assert.equal(risingBody.isGrounded, undefined);
  const touchingBody = { x: 0, y: 10, width: 10, height: 10, velocityY: -560 };
  assert.equal(resolveVerticalCollision(touchingBody, platform, platform, 10), null);
  const overlappingBody = { x: 0, y: 16, width: 10, height: 10, velocityY: 100 };
  assert.equal(resolveVerticalCollision(overlappingBody, platform, platform, 16), "top");
  assert.equal(overlappingBody.y, 10);
  assert.throws(() => rectanglesOverlap(null, platform), /finite coordinates/);
});

test("a jump on the zero-delta startup frame remains airborne", () => {
  const { player, physics, colliders } = createPlayerHarness();

  assert.equal(
    physics.update(player, 0, { direction: 0, jumpPressed: true }, colliders),
    false,
  );
  assert.equal(player.isGrounded, false);
  assert.equal(player.velocityY, -GAME_CONFIG.player.jumpVelocity);
  assert.equal(player.y, GAME_CONFIG.player.floorY - player.height);
});

test("the arena ceiling blocks upward movement", () => {
  const { player, physics } = createPlayerHarness([]);
  player.y = GAME_CONFIG.player.ceilingY + 1;
  player.velocityY = -1000;
  player.isGrounded = false;

  physics.update(player, GAME_CONFIG.player.maxPhysicsStep, { direction: 0, jumpPressed: false }, []);
  assert.equal(player.y, GAME_CONFIG.player.ceilingY);
  assert.equal(player.velocityY, 0);
});

test("player lands on platforms and cannot jump through their undersides", () => {
  const { player, physics, colliders } = createPlayerHarness();
  const platform = colliders.find((collider) => collider.id === "synchronized-platform");

  player.x = 200;
  player.y = platform.y - player.height - 8;
  player.velocityY = 500;
  player.isGrounded = false;
  physics.update(player, 0.1, { direction: 0, jumpPressed: false }, colliders);
  assert.equal(player.y, platform.y - player.height);
  assert.equal(player.isGrounded, true);
  assert.equal(player.groundPlatformId, platform.id);
  assert.equal(player.velocityY, 0);

  player.y = platform.y + platform.height + 1;
  player.velocityY = -700;
  player.isGrounded = false;
  player.groundPlatformId = null;
  physics.update(player, 0.1, { direction: 0, jumpPressed: false }, colliders);
  assert.ok(player.y >= platform.y + platform.height);
  assert.ok(player.velocityY > 0);
  assert.equal(player.isGrounded, false);
});

test("player collides with solid barriers and moves with a moving platform", () => {
  const facilityDoor = createFacilityColliders().find((collider) => collider.id === "exit-door");
  assert.deepEqual(
    [facilityDoor.x, facilityDoor.y, facilityDoor.width, facilityDoor.height],
    [1104, 338, 102, 250],
  );

  const barrier = { id: "door", kind: "barrier", x: 140, y: 400, width: 40, height: 100 };
  const { player, physics } = createPlayerHarness([barrier]);
  player.x = 100;
  player.y = 420;
  player.isGrounded = false;
  physics.update(player, 0.2, { direction: 1, jumpPressed: false }, [barrier]);
  assert.equal(player.x, barrier.x - player.width);
  assert.equal(player.velocityX, 0);

  const movingPlatform = {
    id: "moving-platform",
    kind: "platform",
    previousX: 100,
    previousY: 300,
    x: 120,
    y: 300,
    width: 100,
    height: 20,
  };
  const movingPlayer = new Player();
  movingPlayer.x = 110;
  movingPlayer.y = 300 - movingPlayer.height;
  movingPlayer.isGrounded = true;
  movingPlayer.groundPlatformId = movingPlatform.id;
  const movingPhysics = new PhysicsSystem();
  movingPhysics.update(
    movingPlayer,
    0.1,
    { direction: 0, jumpPressed: false },
    [movingPlatform],
  );
  assert.ok(Math.abs(movingPlayer.x - 130) < 1e-8);
  assert.equal(movingPlayer.y, 300 - movingPlayer.height);
  assert.equal(movingPlayer.groundPlatformId, movingPlatform.id);
});

test("fall detection safely respawns the player at the configured spawn", () => {
  const { player, physics } = createPlayerHarness([]);
  player.x = 500;
  player.y = GAME_CONFIG.player.respawnThresholdY - 1;
  player.velocityX = 180;
  player.velocityY = 900;
  player.isGrounded = false;

  assert.equal(
    physics.update(player, 1 / 60, { direction: 0, jumpPressed: false }, []),
    true,
  );
  assert.equal(player.x, GAME_CONFIG.player.startX);
  assert.equal(player.y, GAME_CONFIG.player.floorY - player.height);
  assert.equal(player.velocityX, 0);
  assert.equal(player.velocityY, 0);
  assert.equal(player.isGrounded, true);
  assert.equal(player.respawnCount, 1);
  assert.equal(player.respawnFeedbackTime, 1.5);
});

test("temporal facility draws distinct platforms, controls, switch, hazard, and exit", () => {
  const calls = [];
  const renderer = {
    drawRectangle: (...args) => calls.push(["rectangle", ...args]),
    drawCircle: (...args) => calls.push(["circle", ...args]),
    drawLine: (...args) => calls.push(["line", ...args]),
    drawText: (...args) => calls.push(["text", ...args]),
  };

  drawTemporalFacility(renderer, 12.5);

  const labels = calls.filter(([type]) => type === "text").map(([, text]) => text);
  assert(labels.includes("MASTER CLOCK"));
  assert(labels.includes("SYNCHRONIZED PLATFORM"));
  assert(labels.includes("DELAYED PLATFORM"));
  assert(labels.includes("ADVANCED PLATFORM"));
  assert(labels.includes("TIME CONTROL"));
  assert(labels.includes("SWITCH"));
  assert(labels.includes("EXIT"));
  assert(labels.includes("CAUTION / STATIC HAZARD MARKING"));
  assert(calls.some(([type]) => type === "rectangle"));
  assert(calls.some(([type]) => type === "circle"));
  assert(calls.some(([type]) => type === "line"));
});

test("synchronization environment renders both platforms, the door, and its hazard", () => {
  const calls = [];
  const renderer = {
    drawRectangle: (...args) => calls.push(["rectangle", ...args]),
    drawText: (...args) => calls.push(["text", ...args]),
    drawLine: (...args) => calls.push(["line", ...args]),
    drawCircle: (...args) => calls.push(["circle", ...args]),
  };
  const object = (name) => ({
    render() {
      calls.push(["object", name]);
    },
  });

  drawSynchronizationEnvironment(renderer, 12.5, {
    platforms: [object("PLATFORM A"), object("PLATFORM B")],
    door: object("EXIT"),
    hazards: [object("SWEEPER")],
    manualSwitch: object("SWITCH"),
    floorSections: [],
    isSwitchNearby: false,
  });

  const renderedObjects = calls
    .filter(([type]) => type === "object")
    .map(([, label]) => label);
  assert.deepEqual(renderedObjects, ["PLATFORM A", "PLATFORM B", "SWEEPER", "SWITCH", "EXIT"]);
  const labels = calls.filter(([type]) => type === "text").map(([, label]) => label);
  assert(labels.includes("SECTOR 02 / SYNCHRONIZATION CHAMBER"));
  assert(labels.includes("CROSSING A"));
  assert(labels.includes("CROSSING B"));
  assert(calls.some(([type]) => type === "rectangle"));
  assert(calls.some(([type]) => type === "circle"));
  assert(calls.some(([type]) => type === "line"));
});

test("advanced level renderer draws its configured bridges, switches, hazards, and doors", () => {
  const calls = [];
  const renderer = {
    drawRectangle: (...args) => calls.push(["rectangle", ...args]),
    drawCircle: (...args) => calls.push(["circle", ...args]),
    drawLine: (...args) => calls.push(["line", ...args]),
    drawText: (...args) => calls.push(["text", ...args]),
  };
  const object = (name) => ({
    render() {
      calls.push(["object", name]);
    },
  });

  drawAdvancedLevelEnvironment(renderer, 3.2, {
    ...GAME_CONFIG.levels.hazardFoundry,
    platforms: [object("BRIDGE A"), object("BRIDGE B")],
    doors: [object("RELAY DOOR"), object("EXIT")],
    hazards: [object("SWEEPER"), object("PULSE")],
    obstacles: [],
    manualSwitches: [object("SWITCH A"), object("SWITCH B")],
    switchProximityStates: [true, false],
  });

  const labels = calls.filter(([type]) => type === "text").map(([, text]) => text);
  const renderedObjects = calls
    .filter(([type]) => type === "object")
    .map(([, name]) => name);
  assert(labels.includes("SECTOR 04 / TEMPORAL HAZARD FOUNDRY"));
  assert(labels.includes("HAZARD ARRAY"));
  assert.deepEqual(renderedObjects, [
    "BRIDGE A",
    "BRIDGE B",
    "SWEEPER",
    "PULSE",
    "SWITCH A",
    "SWITCH B",
    "RELAY DOOR",
    "EXIT",
  ]);
  assert(calls.some(([type]) => type === "circle"));
  assert(calls.some(([type]) => type === "line"));
});

test("renderer keeps its logical aspect ratio and exposes drawing helpers", () => {
  const calls = [];
  let gradientCount = 0;
  const context = {
    createRadialGradient() {
      gradientCount += 1;
      return { addColorStop() {} };
    },
    clearRect(...args) {
      calls.push(["clearRect", ...args]);
    },
    fillRect(...args) {
      calls.push(["fillRect", ...args]);
    },
    strokeRect(...args) {
      calls.push(["strokeRect", ...args]);
    },
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    fillText(...args) {
      calls.push(["fillText", ...args]);
    },
    drawImage(...args) {
      calls.push(["drawImage", ...args]);
    },
    save() {},
    restore() {},
    translate() {},
    ellipse() {},
  };
  const container = { clientWidth: 960, clientHeight: 540 };
  const canvas = {
    width: 1280,
    height: 720,
    parentElement: container,
    style: {},
    getContext: () => context,
  };
  const renderer = new Renderer(canvas);

  assert.equal(renderer.resize(), true);
  assert.equal(canvas.style.width, "960px");
  assert.equal(canvas.style.height, "540px");
  container.clientWidth = 1000;
  container.clientHeight = 500;
  renderer.resize();
  assert.ok(
    Math.abs(
      Number.parseFloat(canvas.style.width) / Number.parseFloat(canvas.style.height) - 1280 / 720,
    ) < 1e-12,
  );
  assert.equal(canvas.width, 1280);
  assert.equal(canvas.height, 720);

  renderer.render(1);
  renderer.drawRectangle(1, 2, 3, 4, "#fff", "#000", 2);
  renderer.drawCircle(5, 6, 7, "#fff");
  renderer.drawLine(1, 2, 3, 4, "#fff");
  renderer.drawText("test", 1, 2, "#fff");
  assert.equal(renderer.drawSprite({ complete: false }, 0, 0, 1, 1), false);
  assert.equal(renderer.drawSprite({ complete: true }, 0, 0, 1, 1), true);

  assert.equal(gradientCount, 1);
  assert.equal(calls.filter(([name]) => name === "clearRect").length, 1);
  assert(calls.some(([name]) => name === "strokeRect"));
  assert(calls.some(([name]) => name === "fillText"));
  assert(calls.some(([name]) => name === "drawImage"));
});

test("game loop prevents duplicate starts and caps delta time", () => {
  const callbacks = new Map();
  const deltas = [];
  let nextHandle = 0;
  const loop = new GameLoop({
    update: (deltaTime) => deltas.push(deltaTime),
    render: () => {},
    requestFrame: (callback) => {
      const handle = ++nextHandle;
      callbacks.set(handle, callback);
      return handle;
    },
    cancelFrame: (handle) => callbacks.delete(handle),
  });
  const step = (timestamp) => {
    const [handle, callback] = callbacks.entries().next().value;
    callbacks.delete(handle);
    callback(timestamp);
  };

  assert.equal(loop.start(), true);
  assert.equal(loop.start(), false);
  assert.equal(callbacks.size, 1);
  step(1000);
  step(1050);
  step(5000);
  assert.deepEqual(deltas, [0, 0.05, 0.1]);
  assert.equal(callbacks.size, 1);
  assert.equal(loop.stop(), true);
  assert.equal(callbacks.size, 0);
  assert.equal(loop.stop(), false);
});

test("state manager enters, exits, updates, and renders the selected state", () => {
  const calls = [];
  const manager = new StateManager();
  manager.register("title", {
    enter: () => calls.push("title:enter"),
    exit: () => calls.push("title:exit"),
    update: (delta) => calls.push(`title:update:${delta}`),
    render: () => calls.push("title:render"),
  });
  manager.register("playing", {
    enter: () => calls.push("playing:enter"),
    update: () => calls.push("playing:update"),
  });

  assert.equal(manager.change("title"), true);
  manager.update(0.016);
  manager.render({});
  assert.equal(manager.change("playing"), true);
  manager.update(0.032);
  assert.equal(manager.change("playing"), false);
  assert.equal(manager.currentName, "playing");
  assert.deepEqual(calls, [
    "title:enter",
    "title:update:0.016",
    "title:render",
    "title:exit",
    "playing:enter",
    "playing:update",
  ]);
  assert.throws(() => manager.change("missing"), /not registered/);
});

test("input manager tracks keyboard and pointer input and clears stale presses", () => {
  class InputEvent extends Event {
    constructor(type, values = {}) {
      super(type);
      Object.assign(this, values);
    }
  }
  class FakeCanvas extends EventTarget {
    width = 1280;
    height = 720;

    getBoundingClientRect() {
      return { left: 100, top: 50, right: 740, bottom: 410, width: 640, height: 360 };
    }
  }

  const target = new EventTarget();
  const canvas = new FakeCanvas();
  const input = new InputManager({ canvas, target });
  assert.equal(input.attach(), true);
  assert.equal(input.attach(), false);

  target.dispatchEvent(new InputEvent("keydown", { key: "a", code: "KeyA", repeat: false }));
  assert.equal(input.isKeyDown("a"), true);
  assert.equal(input.isKeyDown("keya"), true);
  assert.equal(input.wasKeyPressed("a"), true);
  input.endFrame();
  assert.equal(input.wasKeyPressed("a"), false);
  target.dispatchEvent(new InputEvent("keyup", { key: "a", code: "KeyA" }));
  assert.equal(input.isKeyDown("a"), false);

  let preventDefaultCalls = 0;
  input.onKeyDown({
    key: " ",
    code: "Space",
    repeat: false,
    target: { matches: (selector) => selector === "[data-game-input]" },
    preventDefault: () => {
      preventDefaultCalls += 1;
    },
  });
  assert.equal(preventDefaultCalls, 1);
  input.onKeyDown({
    key: " ",
    code: "Space",
    repeat: false,
    target: { matches: () => false },
    preventDefault: () => {
      preventDefaultCalls += 1;
    },
  });
  assert.equal(preventDefaultCalls, 1);
  input.clear();

  canvas.dispatchEvent(
    new InputEvent("pointerdown", { clientX: 420, clientY: 230, buttons: 1 }),
  );
  assert.equal(input.isPointerDown(), true);
  assert.equal(input.wasPointerPressed(), true);
  assert.deepEqual(input.getPointerPosition(), { x: 640, y: 360, inside: true });
  target.dispatchEvent(new Event("pointerup"));
  assert.equal(input.isPointerDown(), false);

  target.dispatchEvent(new Event("blur"));
  assert.equal(input.isPointerDown(), false);
  input.detach();
  target.dispatchEvent(new InputEvent("keydown", { key: "d", code: "KeyD" }));
  assert.equal(input.isKeyDown("d"), false);
});

test("asset manager reuses successful image loads and retries failed requests", async () => {
  class FakeImage {
    static instances = [];

    constructor() {
      FakeImage.instances.push(this);
    }

    set src(value) {
      this.source = value;
    }
  }

  const assets = new AssetManager({ ImageClass: FakeImage });
  const firstLoad = assets.loadImage("timeline.png");
  const repeatedLoad = assets.loadImage("timeline.png");
  assert.equal(firstLoad, repeatedLoad);
  await Promise.resolve();
  const image = FakeImage.instances[0];
  image.onload();
  assert.equal(await firstLoad, image);

  const failedLoad = assets.loadImage("missing.png");
  await Promise.resolve();
  FakeImage.instances[1].onerror();
  await assert.rejects(failedLoad, /Unable to load image/);
  const retry = assets.loadImage("missing.png");
  await Promise.resolve();
  assert.equal(FakeImage.instances.length, 3);
  FakeImage.instances[2].onload();
  await retry;
});

test("asset manager loads and caches audio", async () => {
  class FakeAudio {
    static instances = [];

    constructor() {
      FakeAudio.instances.push(this);
    }

    load() {}

    set src(value) {
      this.source = value;
    }
  }

  const assets = new AssetManager({ AudioClass: FakeAudio });
  const firstLoad = assets.loadAudio("ambient.ogg");
  assert.equal(assets.loadAudio("ambient.ogg"), firstLoad);
  await Promise.resolve();
  const audio = FakeAudio.instances[0];
  assert.equal(audio.preload, "auto");
  audio.oncanplaythrough();
  assert.equal(await firstLoad, audio);
});

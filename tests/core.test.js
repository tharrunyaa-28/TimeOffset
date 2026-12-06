import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../src/config.js";
import { AssetManager } from "../src/core/asset-manager.js";
import { GameLoop } from "../src/core/game-loop.js";
import { InputManager } from "../src/core/input-manager.js";
import { Renderer } from "../src/core/renderer.js";
import { StateManager } from "../src/core/state-manager.js";
import { Player } from "../src/entities/player.js";
import { drawTemporalFacility } from "../src/systems/temporal-facility.js";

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

test("player movement updates position, facing, and animation state", () => {
  const player = new Player();
  const input = new TestInput();
  const startX = player.x;

  input.press("d");
  player.update(0.1, input);
  assert.equal(player.x, startX + 27);
  assert.equal(player.velocityX, 270);
  assert.equal(player.facing, 1);
  assert.equal(player.state, "walking");

  input.release("d");
  input.press("ArrowLeft");
  player.update(0.1, input);
  assert.equal(player.facing, -1);
  assert.equal(player.state, "walking");

  input.release("ArrowLeft");
  player.update(0.1, input);
  assert.equal(player.velocityX, 0);
  assert.equal(player.state, "idle");
});

test("player jumps once, transitions to falling, and lands on the floor", () => {
  const player = new Player();
  const input = new TestInput();
  const floorPosition = player.y;

  input.press(" ");
  player.update(0.1, input);
  assert.equal(player.isGrounded, false);
  assert.equal(player.state, "jumping");
  assert.ok(player.y < floorPosition);
  input.endFrame();

  for (let frame = 0; frame < 4; frame += 1) {
    player.update(0.1, input);
  }
  assert.equal(player.state, "falling");
  const fallingY = player.y;
  player.update(0.1, input);
  assert.ok(player.y > fallingY);

  for (let frame = 0; frame < 20 && !player.isGrounded; frame += 1) {
    player.update(0.1, input);
  }
  assert.equal(player.isGrounded, true);
  assert.equal(player.y, floorPosition);
  assert.equal(player.velocityY, 0);
  assert.equal(player.state, "idle");

  input.press("w");
  player.update(0.1, input);
  assert.equal(player.state, "jumping");
  input.endFrame();
  input.press("w");
  player.update(0.1, input);
  assert.equal(player.state, "jumping");
  assert.notEqual(player.velocityY, -GAME_CONFIG.player.jumpVelocity);
});

test("player stays inside horizontal arena boundaries", () => {
  const player = new Player();
  const input = new TestInput();

  input.press("d");
  for (let frame = 0; frame < 100; frame += 1) {
    player.update(0.1, input);
  }
  assert.equal(player.x, GAME_CONFIG.player.maxX - player.width);
  assert.equal(player.velocityX, 0);
  assert.equal(player.state, "idle");

  input.release("d");
  input.press("a");
  for (let frame = 0; frame < 100; frame += 1) {
    player.update(0.1, input);
  }
  assert.equal(player.x, GAME_CONFIG.player.minX);
  assert.equal(player.velocityX, 0);
  assert.equal(player.state, "idle");
});

test("time-device interaction gives range-based temporary feedback", () => {
  const player = new Player();
  const target = GAME_CONFIG.interaction.timeControl;
  const input = new TestInput();

  player.x = target.x - player.width / 2;
  assert.equal(player.interactWith(target), true);
  assert.equal(player.deviceActive, true);
  assert.equal(player.interactionMessage, "TIME DEVICE LINKED");
  player.update(1.5, input);
  assert.equal(player.deviceActive, false);
  assert.equal(player.interactionMessage, "");

  player.x = GAME_CONFIG.player.minX;
  assert.equal(player.interactWith(target), false);
  assert.equal(player.deviceActive, false);
  assert.equal(player.interactionMessage, "NO DEVICE IN RANGE");
  assert.throws(() => player.interactWith({ x: 1, y: 1 }), /target position and non-negative range/);
});

test("player renderer draws character and active interaction cues", () => {
  const player = new Player();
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

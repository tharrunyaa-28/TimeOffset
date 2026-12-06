import { GAME_CONFIG } from "../config.js";

export class GameLoop {
  constructor({
    update,
    render,
    maxDeltaTime = GAME_CONFIG.loop.maxDeltaTime,
    requestFrame = (callback) => globalThis.requestAnimationFrame(callback),
    cancelFrame = (handle) => globalThis.cancelAnimationFrame(handle),
  }) {
    if (typeof update !== "function" || typeof render !== "function") {
      throw new TypeError("GameLoop requires update and render callbacks.");
    }
    if (
      !Number.isFinite(maxDeltaTime) ||
      maxDeltaTime <= 0 ||
      typeof requestFrame !== "function" ||
      typeof cancelFrame !== "function"
    ) {
      throw new TypeError("GameLoop requires a positive delta limit and animation-frame functions.");
    }

    this.updateCallback = update;
    this.renderCallback = render;
    this.maxDeltaTime = maxDeltaTime;
    this.requestFrame = requestFrame;
    this.cancelFrame = cancelFrame;
    this.running = false;
    this.frameHandle = null;
    this.lastTimestamp = null;
    this.tick = this.tick.bind(this);
  }

  start() {
    if (this.running) {
      return false;
    }

    this.running = true;
    this.lastTimestamp = null;
    this.frameHandle = this.requestFrame(this.tick);
    return true;
  }

  stop() {
    if (!this.running) {
      return false;
    }

    this.running = false;
    if (this.frameHandle !== null) {
      this.cancelFrame(this.frameHandle);
      this.frameHandle = null;
    }
    this.lastTimestamp = null;
    return true;
  }

  tick(timestamp) {
    if (!this.running) {
      return;
    }

    this.frameHandle = null;
    const deltaTime =
      this.lastTimestamp === null
        ? 0
        : Math.min(Math.max((timestamp - this.lastTimestamp) / 1000, 0), this.maxDeltaTime);
    this.lastTimestamp = timestamp;

    this.updateCallback(deltaTime);
    this.renderCallback(deltaTime, timestamp / 1000);

    if (this.running) {
      this.frameHandle = this.requestFrame(this.tick);
    }
  }
}

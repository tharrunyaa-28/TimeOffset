import { GAME_CONFIG } from "../config.js";
import { TimeControlledObject } from "./time-controlled-object.js";
import {
  getActivationCycleDuration,
  isActiveDuringCycle,
} from "../utils/time-patterns.js";

export class TimeSwitch extends TimeControlledObject {
  constructor(options) {
    const {
      x,
      y,
      width = 78,
      height = 42,
      activationDelay = 0,
      activationDuration = 1,
      deactivationDelay = 1,
    } = options;
    getActivationCycleDuration(activationDelay, activationDuration, deactivationDelay);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new TypeError("Switch coordinates must be finite numbers.");
    }
    if (!Number.isFinite(width) || width < 30 || !Number.isFinite(height) || height < 30) {
      throw new RangeError("Switch dimensions must fit the rendered control.");
    }
    super(options);

    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.activationDelay = activationDelay;
    this.activationDuration = activationDuration;
    this.deactivationDelay = deactivationDelay;
    this.isActive = false;
    this.update();
  }

  update() {
    const timeline = super.update();
    this.isActive = isActiveDuringCycle(
      timeline.effectiveTime,
      this.activationDelay,
      this.activationDuration,
      this.deactivationDelay,
    );
    return timeline;
  }

  render(renderer) {
    const activeColor = this.isActive ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.orange;
    renderer.drawRectangle(
      this.x,
      this.y,
      this.width,
      this.height,
      GAME_CONFIG.colors.facilityMachine,
      this.stateColor,
      2,
    );
    renderer.drawCircle(
      this.x + this.width / 2,
      this.y + 17,
      11,
      activeColor,
      GAME_CONFIG.colors.facilityText,
      2,
    );
    renderer.drawLine(
      this.x + this.width / 2,
      this.y + 4,
      this.x + this.width / 2,
      this.y + 17,
      GAME_CONFIG.colors.facilityText,
      3,
    );
    renderer.drawText(
      `SWITCH / ${this.isActive ? "ACTIVE" : "IDLE"} / ${this.timeState.toUpperCase()}`,
      this.x + this.width / 2,
      this.y + this.height + 16,
      this.stateColor,
      "8px monospace",
      "center",
    );
  }
}

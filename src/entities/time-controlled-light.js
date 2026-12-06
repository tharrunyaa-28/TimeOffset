import { GAME_CONFIG } from "../config.js";
import { TimeControlledObject } from "./time-controlled-object.js";
import {
  getActivationCycleDuration,
  isActiveDuringCycle,
} from "../utils/time-patterns.js";

export class TimeControlledLight extends TimeControlledObject {
  constructor(options) {
    const {
      x,
      y,
      radius = 12,
      activationDelay = 0,
      activationDuration = 1,
      deactivationDelay = 1,
    } = options;
    getActivationCycleDuration(activationDelay, activationDuration, deactivationDelay);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new TypeError("Light coordinates must be finite numbers.");
    }
    if (!Number.isFinite(radius) || radius <= 0) {
      throw new RangeError("Light radius must be finite and positive.");
    }
    super(options);

    this.x = x;
    this.y = y;
    this.radius = radius;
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
    const activeColor = this.isActive ? this.stateColor : GAME_CONFIG.colors.facilityMuted;
    renderer.drawRectangle(
      this.x - this.radius - 11,
      this.y - this.radius - 9,
      (this.radius + 11) * 2,
      (this.radius + 9) * 2,
      GAME_CONFIG.colors.facilityMachine,
      GAME_CONFIG.colors.facilitySteel,
    );
    renderer.drawCircle(this.x, this.y, this.radius, activeColor, this.stateColor, 2);
    if (this.isActive) {
      renderer.drawCircle(this.x, this.y, this.radius / 3, GAME_CONFIG.colors.facilityText);
    }
    renderer.drawText(
      `INDICATOR / ${this.isActive ? "ON" : "OFF"} / ${this.timeState.toUpperCase()}`,
      this.x,
      this.y + this.radius + 20,
      this.stateColor,
      "8px monospace",
      "center",
    );
  }
}

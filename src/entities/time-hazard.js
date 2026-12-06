import { GAME_CONFIG } from "../config.js";
import { TimeControlledObject } from "./time-controlled-object.js";
import {
  getActivationCycleDuration,
  getPingPongCycleDuration,
  getPingPongProgress,
  isActiveDuringCycle,
} from "../utils/time-patterns.js";

function assertRectangle(x, y, width, height) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError("Hazard coordinates must be finite numbers.");
  }
  if (
    !Number.isFinite(width) ||
    width <= 0 ||
    !Number.isFinite(height) ||
    height <= 0
  ) {
    throw new RangeError("Hazard dimensions must be finite and positive.");
  }
}

export class TimeHazard extends TimeControlledObject {
  constructor(options) {
    const {
      x,
      y,
      width,
      height,
      axis = "x",
      movementDistance = 0,
      movementDuration = 2,
      waitingDuration = 0,
      activationDelay = 0,
      warningDuration = 0.8,
      activationDuration = 1,
      deactivationDelay = 2,
    } = options;
    assertRectangle(x, y, width, height);
    if (axis !== "x" && axis !== "y") {
      throw new TypeError('Hazard movement axis must be "x" or "y".');
    }
    if (!Number.isFinite(movementDistance)) {
      throw new TypeError("Hazard movement distance must be a finite number.");
    }
    getPingPongCycleDuration(movementDuration, waitingDuration);
    getActivationCycleDuration(activationDelay, activationDuration, deactivationDelay);
    if (
      !Number.isFinite(warningDuration) ||
      warningDuration <= 0 ||
      warningDuration > activationDuration ||
      warningDuration > deactivationDelay
    ) {
      throw new RangeError(
        "Hazard warning duration must be positive and no longer than its active or safe interval.",
      );
    }
    super(options);

    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.axis = axis;
    this.movementDistance = movementDistance;
    this.movementDuration = movementDuration;
    this.waitingDuration = waitingDuration;
    this.activationDelay = activationDelay;
    this.warningDuration = warningDuration;
    this.activationDuration = activationDuration;
    this.deactivationDelay = deactivationDelay;
    this.isWarning = false;
    this.isDangerous = false;
    this.bounds = { x, y, width, height };
    this.update();
  }

  update() {
    const timeline = super.update();
    const progress = getPingPongProgress(
      timeline.effectiveTime,
      this.movementDuration,
      this.waitingDuration,
    );
    this.x = this.startX + (this.axis === "x" ? this.movementDistance * progress : 0);
    this.y = this.startY + (this.axis === "y" ? this.movementDistance * progress : 0);
    this.bounds.x = this.x;
    this.bounds.y = this.y;
    this.isDangerous = isActiveDuringCycle(
      timeline.effectiveTime,
      this.activationDelay,
      this.activationDuration,
      this.deactivationDelay,
    );
    this.isWarning =
      !this.isDangerous &&
      isActiveDuringCycle(
        timeline.effectiveTime + this.warningDuration,
        this.activationDelay,
        this.activationDuration,
        this.deactivationDelay,
      );
    return timeline;
  }

  render(renderer) {
    const state = this.isDangerous ? "ACTIVE" : this.isWarning ? "WARNING" : "SAFE";
    const color = this.isDangerous
      ? GAME_CONFIG.colors.hazard
      : this.isWarning
        ? GAME_CONFIG.colors.orange
        : GAME_CONFIG.colors.facilityMuted;
    const fill = this.isDangerous
      ? "rgba(250, 100, 116, 0.56)"
      : this.isWarning
        ? "rgba(255, 159, 86, 0.28)"
        : "rgba(21, 36, 50, 0.9)";

    if (this.axis === "x") {
      renderer.drawLine(
        this.startX - 10,
        this.startY + this.height / 2,
        this.startX + this.movementDistance + this.width + 10,
        this.startY + this.height / 2,
        "rgba(250, 100, 116, 0.24)",
        2,
      );
    } else {
      renderer.drawLine(
        this.startX + this.width / 2,
        this.startY - 10,
        this.startX + this.width / 2,
        this.startY + this.movementDistance + this.height + 10,
        "rgba(250, 100, 116, 0.24)",
        2,
      );
    }
    renderer.drawRectangle(this.x, this.y, this.width, this.height, fill, color, 3);
    renderer.drawLine(
      this.x + 5,
      this.y + this.height / 2,
      this.x + this.width - 5,
      this.y + this.height / 2,
      color,
      this.isDangerous ? 4 : 2,
    );
    if (this.isWarning || this.isDangerous) {
      renderer.drawLine(
        this.x + this.width / 2,
        this.y - 20,
        this.x + this.width / 2 - 8,
        this.y - 6,
        color,
        2,
      );
      renderer.drawLine(
        this.x + this.width / 2,
        this.y - 20,
        this.x + this.width / 2 + 8,
        this.y - 6,
        color,
        2,
      );
      renderer.drawLine(
        this.x + this.width / 2 - 8,
        this.y - 6,
        this.x + this.width / 2 + 8,
        this.y - 6,
        color,
        2,
      );
    }
    renderer.drawText(
      `TIME HAZARD / ${state}`,
      this.x + this.width / 2,
      this.y - 24,
      color,
      "8px monospace",
      "center",
    );
  }
}

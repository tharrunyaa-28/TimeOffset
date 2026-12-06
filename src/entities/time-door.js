import { GAME_CONFIG } from "../config.js";
import { TimeControlledObject } from "./time-controlled-object.js";
import {
  getActivationCycleDuration,
  isActiveDuringCycle,
} from "../utils/time-patterns.js";

function assertRectangle(x, y, width, height) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError("Door coordinates must be finite numbers.");
  }
  if (!Number.isFinite(width) || width <= 42 || !Number.isFinite(height) || height <= 36) {
    throw new RangeError("Door dimensions must fit the rendered panels.");
  }
}

export class TimeDoor extends TimeControlledObject {
  constructor(options) {
    const {
      x,
      y,
      width,
      height,
      activationDelay = 0,
      activationDuration = 3,
      deactivationDelay = 3,
    } = options;
    assertRectangle(x, y, width, height);
    getActivationCycleDuration(activationDelay, activationDuration, deactivationDelay);
    super(options);

    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.activationDelay = activationDelay;
    this.activationDuration = activationDuration;
    this.deactivationDelay = deactivationDelay;
    this.triggeredOpen = false;
    this.isOpen = false;
    this.collider = {
      id: this.id,
      kind: "barrier",
      x,
      y,
      width,
      height,
      previousX: x,
      previousY: y,
    };
    this.update();
  }

  update() {
    const timeline = super.update();
    this.isOpen =
      this.triggeredOpen ||
      isActiveDuringCycle(
        timeline.effectiveTime,
        this.activationDelay,
        this.activationDuration,
        this.deactivationDelay,
      );
    return timeline;
  }

  setTriggeredOpen(isOpen) {
    if (typeof isOpen !== "boolean") {
      throw new TypeError("Triggered door state must be a boolean.");
    }
    if (this.triggeredOpen === isOpen) {
      return false;
    }
    this.triggeredOpen = isOpen;
    this.update();
    return true;
  }

  addCollidersTo(colliders) {
    if (!this.isOpen) {
      colliders.push(this.collider);
    }
  }

  render(renderer) {
    const stateColor = this.stateColor;
    renderer.drawRectangle(
      this.x,
      this.y,
      this.width,
      this.height,
      GAME_CONFIG.colors.facilityMachine,
      stateColor,
      3,
    );
    renderer.drawRectangle(
      this.x + 12,
      this.y + 14,
      this.width - 24,
      this.height - 32,
      this.isOpen ? "rgba(9, 17, 26, 0.8)" : "#101c29",
      GAME_CONFIG.colors.facilitySteel,
      2,
    );

    if (this.isOpen) {
      renderer.drawRectangle(
        this.x + 14,
        this.y + 16,
        12,
        this.height - 36,
        GAME_CONFIG.colors.facilitySupport,
        stateColor,
      );
      renderer.drawRectangle(
        this.x + this.width - 26,
        this.y + 16,
        12,
        this.height - 36,
        GAME_CONFIG.colors.facilitySupport,
        stateColor,
      );
    } else {
      renderer.drawLine(
        this.x + this.width / 2,
        this.y + 16,
        this.x + this.width / 2,
        this.y + this.height - 20,
        GAME_CONFIG.colors.facilitySteel,
      );
      renderer.drawRectangle(this.x + 21, this.y + 34, this.width - 42, 8, stateColor);
      renderer.drawCircle(this.x + this.width - 29, this.y + this.height / 2, 5, stateColor);
    }

    renderer.drawRectangle(
      this.x - 8,
      this.y + this.height,
      this.width + 16,
      10,
      GAME_CONFIG.colors.facilitySteel,
    );
    renderer.drawText(
      `TIME DOOR / ${this.isOpen ? "OPEN" : "CLOSED"} / ${this.timeState.toUpperCase()}`,
      this.x + this.width / 2,
      this.y - 12,
      stateColor,
      "8px monospace",
      "center",
    );
  }
}

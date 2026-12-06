import { GAME_CONFIG } from "../config.js";
import { TimeControlledObject } from "./time-controlled-object.js";
import {
  getPingPongCycleDuration,
  getPingPongProgress,
} from "../utils/time-patterns.js";

function assertPositive(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a finite number greater than zero.`);
  }
}

function assertFinite(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
}

export class TimePlatform extends TimeControlledObject {
  constructor(options) {
    const {
      x,
      y,
      width,
      height,
      axis = "y",
      movementDistance = 0,
      movementDuration = 2,
      waitingDuration = 0,
      supports = [],
      startActivated = true,
    } = options;
    assertFinite(x, "Platform X coordinate");
    assertFinite(y, "Platform Y coordinate");
    assertPositive(width, "Platform width");
    assertPositive(height, "Platform height");
    assertFinite(movementDistance, "Platform movement distance");
    assertPositive(movementDuration, "Platform movement duration");
    if (!Number.isFinite(waitingDuration) || waitingDuration < 0) {
      throw new RangeError("Platform waiting duration must be finite and non-negative.");
    }
    if (axis !== "x" && axis !== "y") {
      throw new TypeError('Platform movement axis must be "x" or "y".');
    }
    if (!Array.isArray(supports)) {
      throw new TypeError("Platform supports must be an array.");
    }
    if (typeof startActivated !== "boolean") {
      throw new TypeError("Platform start-activated state must be a boolean.");
    }
    getPingPongCycleDuration(movementDuration, waitingDuration);
    const supportIds = new Set([options.id]);
    for (const support of supports) {
      if (
        !support ||
        typeof support.id !== "string" ||
        support.id.length === 0 ||
        supportIds.has(support.id)
      ) {
        throw new TypeError("Platform and support collider IDs must be unique non-empty strings.");
      }
      supportIds.add(support.id);
      assertFinite(support.offsetX, "Platform support X offset");
      assertFinite(support.offsetY, "Platform support Y offset");
      assertPositive(support.width, "Platform support width");
      assertPositive(support.height, "Platform support height");
    }

    super(options);
    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;
    this.previousX = x;
    this.previousY = y;
    this.width = width;
    this.height = height;
    this.axis = axis;
    this.movementDistance = movementDistance;
    this.movementDuration = movementDuration;
    this.waitingDuration = waitingDuration;
    this.motionPaused = false;
    this.isTriggeredActive = startActivated;
    this.startActivated = startActivated;
    this.collider = {
      id: this.id,
      kind: "platform",
      x,
      y,
      width,
      height,
      previousX: x,
      previousY: y,
    };
    this.supports = supports.map((support) => ({
      id: support.id,
      kind: "barrier",
      offsetX: support.offsetX,
      offsetY: support.offsetY,
      width: support.width,
      height: support.height,
      x: x + support.offsetX,
      y: y + support.offsetY,
      previousX: x + support.offsetX,
      previousY: y + support.offsetY,
    }));
    this.update();
  }

  update() {
    const shouldPause = this.motionPaused || !this.isTriggeredActive;
    const isPaused = this.timeOffsetSystem.getObject(this.id).paused;
    if (shouldPause && !isPaused) {
      this.timeOffsetSystem.pause(this.id);
    } else if (!shouldPause && isPaused) {
      this.timeOffsetSystem.resume(this.id);
    }
    const previousX = this.x;
    const previousY = this.y;
    const timeline = super.update();
    const progress = getPingPongProgress(
      timeline.effectiveTime,
      this.movementDuration,
      this.waitingDuration,
    );
    this.x = this.startX + (this.axis === "x" ? this.movementDistance * progress : 0);
    this.y = this.startY + (this.axis === "y" ? this.movementDistance * progress : 0);
    this.collider.previousX = previousX;
    this.collider.previousY = previousY;
    this.collider.x = this.x;
    this.collider.y = this.y;

    for (const support of this.supports) {
      support.previousX = support.x;
      support.previousY = support.y;
      support.x = this.x + support.offsetX;
      support.y = this.y + support.offsetY;
    }
    return timeline;
  }

  addCollidersTo(colliders) {
    colliders.push(this.collider);
    for (const support of this.supports) {
      colliders.push(support);
    }
  }

  setMotionPaused(isPaused) {
    if (typeof isPaused !== "boolean") {
      throw new TypeError("Platform pause state must be a boolean.");
    }
    if (this.motionPaused === isPaused) {
      return false;
    }
    this.motionPaused = isPaused;
    this.update();
    return true;
  }

  setTriggeredActive(isActive) {
    if (typeof isActive !== "boolean") {
      throw new TypeError("Platform activation state must be a boolean.");
    }
    if (this.isTriggeredActive === isActive) {
      return false;
    }
    if (isActive) {
      this.timeOffsetSystem.reanchorLocalTimeToGlobal(this.id);
    }
    this.isTriggeredActive = isActive;
    this.update();
    return true;
  }

  render(renderer, label = "TIME PLATFORM") {
    const supportColor = GAME_CONFIG.colors.facilitySupport;
    for (const support of this.supports) {
      renderer.drawRectangle(
        support.x,
        support.y,
        support.width,
        support.height,
        supportColor,
        GAME_CONFIG.colors.facilitySteel,
      );
    }
    renderer.drawRectangle(
      this.x,
      this.y,
      this.width,
      this.height,
      GAME_CONFIG.colors.facilityPlatform,
      GAME_CONFIG.colors.facilitySteel,
      2,
    );
    renderer.drawRectangle(this.x, this.y, this.width, 5, this.stateColor);
    renderer.drawLine(
      this.x + 12,
      this.y + this.height - 8,
      this.x + this.width - 12,
      this.y + this.height - 8,
      "rgba(191, 212, 224, 0.2)",
    );
    renderer.drawText(
      `${label} / ${this.isTriggeredActive ? this.timeState.toUpperCase() : "STANDBY"}`,
      this.x + this.width / 2,
      this.y - 10,
      this.isTriggeredActive ? this.stateColor : GAME_CONFIG.colors.facilityMuted,
      "9px monospace",
      "center",
    );
  }
}

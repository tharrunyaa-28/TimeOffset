import { GAME_CONFIG } from "../config.js";
import { TimeControlledObject } from "./time-controlled-object.js";
import {
  getPingPongCycleDuration,
  getPingPongProgress,
} from "../utils/time-patterns.js";

function assertDimensions(x, y, width, height) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError("Obstacle coordinates must be finite numbers.");
  }
  if (!Number.isFinite(width) || width < 10 || !Number.isFinite(height) || height < 8) {
    throw new RangeError("Obstacle dimensions must fit the rendered marker.");
  }
}

export class TimeMovingObstacle extends TimeControlledObject {
  constructor(options) {
    const {
      x,
      y,
      width,
      height,
      axis = "x",
      movementDistance = 100,
      movementDuration = 2,
      waitingDuration = 0,
    } = options;
    assertDimensions(x, y, width, height);
    if (axis !== "x" && axis !== "y") {
      throw new TypeError('Obstacle movement axis must be "x" or "y".');
    }
    if (!Number.isFinite(movementDistance)) {
      throw new TypeError("Obstacle movement distance must be a finite number.");
    }
    if (!Number.isFinite(movementDuration) || movementDuration <= 0) {
      throw new RangeError("Obstacle movement duration must be finite and positive.");
    }
    if (!Number.isFinite(waitingDuration) || waitingDuration < 0) {
      throw new RangeError("Obstacle waiting duration must be finite and non-negative.");
    }
    getPingPongCycleDuration(movementDuration, waitingDuration);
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
    return timeline;
  }

  addCollidersTo(colliders) {
    colliders.push(this.collider);
  }

  render(renderer) {
    renderer.drawRectangle(
      this.x,
      this.y,
      this.width,
      this.height,
      "#321d26",
      GAME_CONFIG.colors.hazard,
      2,
    );
    renderer.drawRectangle(this.x + 4, this.y + 4, this.width - 8, 4, this.stateColor);
    renderer.drawText(
      `OBSTACLE / ${this.timeState.toUpperCase()}`,
      this.x + this.width / 2,
      this.y - 8,
      GAME_CONFIG.colors.hazard,
      "8px monospace",
      "center",
    );
  }
}

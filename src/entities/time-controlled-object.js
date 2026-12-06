import { GAME_CONFIG } from "../config.js";

const timeStateColors = Object.freeze({
  advanced: GAME_CONFIG.colors.purple,
  delayed: GAME_CONFIG.colors.orange,
  normal: GAME_CONFIG.colors.accent,
  paused: GAME_CONFIG.colors.facilityMuted,
  synchronized: GAME_CONFIG.colors.green,
});

export class TimeControlledObject {
  constructor({
    id,
    displayName = id,
    timeOffsetSystem,
    baseTimeline = 0,
    timeOffset = 0,
    timeSpeed = 1,
  }) {
    if (
      !timeOffsetSystem ||
      typeof timeOffsetSystem.registerObject !== "function" ||
      typeof timeOffsetSystem.getObject !== "function" ||
      typeof timeOffsetSystem.reset !== "function"
    ) {
      throw new TypeError("Time-controlled objects require a TimeOffsetSystem.");
    }
    if (typeof displayName !== "string" || displayName.trim().length === 0) {
      throw new TypeError("Time-controlled objects require a non-empty display name.");
    }

    this.id = id;
    this.displayName = displayName;
    this.timeOffsetSystem = timeOffsetSystem;
    this.timeline = timeOffsetSystem.registerObject(id, {
      baseTimeline,
      timeOffset,
      timeSpeed,
    });
  }

  update() {
    this.timeline = this.timeOffsetSystem.getObject(this.id);
    return this.timeline;
  }

  reset(options = {}) {
    this.timeOffsetSystem.reset(this.id, options);
    return this.update();
  }

  get timeState() {
    return this.timeline.state;
  }

  get stateColor() {
    return timeStateColors[this.timeline.state];
  }

  addCollidersTo() {}
}

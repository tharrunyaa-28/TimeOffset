import { GAME_CONFIG } from "../config.js";

const stateColors = Object.freeze({
  advanced: GAME_CONFIG.colors.purple,
  delayed: GAME_CONFIG.colors.orange,
  normal: GAME_CONFIG.colors.accent,
  paused: GAME_CONFIG.colors.facilityMuted,
  synchronized: GAME_CONFIG.colors.green,
});

function formatOffset(value) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)} s`;
}

export class TimeControlPanel {
  constructor({
    root,
    objectName,
    offset,
    offsetRange,
    effectiveTime,
    timeState,
    instructions,
    announcement,
  }) {
    const elements = {
      root,
      objectName,
      offset,
      offsetRange,
      effectiveTime,
      timeState,
      instructions,
      announcement,
    };
    for (const [name, element] of Object.entries(elements)) {
      if (!element || typeof element !== "object" || !("textContent" in element)) {
        throw new TypeError(`Time control panel requires its ${name} element.`);
      }
    }
    if (!("hidden" in root) || !timeState.style) {
      throw new TypeError("Time control panel elements must support visibility and state styling.");
    }

    this.root = root;
    this.objectName = objectName;
    this.offset = offset;
    this.offsetRange = offsetRange;
    this.effectiveTime = effectiveTime;
    this.timeState = timeState;
    this.instructions = instructions;
    this.announcement = announcement;
    const settings = GAME_CONFIG.timeOffsetControl;
    this.adjustmentStep = settings.adjustmentStep.toFixed(2);
    this.offsetRange.textContent =
      `${formatOffset(settings.minimumOffset)} to ${formatOffset(settings.maximumOffset)}`;
    this.root.hidden = true;
  }

  update(object, isAdjusting) {
    if (!object || !object.timeline) {
      throw new TypeError("Time control panel updates require a selected timed object.");
    }

    const timeline = object.timeline;
    this.objectName.textContent = object.displayName;
    this.offset.textContent = timeline.isTransitioning
      ? `${formatOffset(timeline.timeOffset)} -> ${formatOffset(timeline.targetOffset)}`
      : formatOffset(timeline.timeOffset);
    this.effectiveTime.textContent = `${timeline.effectiveTime.toFixed(2)} s`;
    this.timeState.textContent = timeline.state.toUpperCase();
    this.timeState.style.color = stateColors[timeline.state];
    this.instructions.textContent = isAdjusting
      ? `A / LEFT: ADVANCE ${this.adjustmentStep} s   D / RIGHT: DELAY ${this.adjustmentStep} s   SPACE: CONFIRM   R: RESET`
      : "OFFSET CONFIRMED   E NEARBY OR CLICK AN OBJECT TO ADJUST";
    this.root.hidden = false;
  }

  announce(message) {
    if (typeof message !== "string") {
      throw new TypeError("Time control announcements must be text.");
    }
    this.announcement.textContent = message;
  }

  hide() {
    this.root.hidden = true;
  }
}

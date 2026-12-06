import { GAME_CONFIG } from "../config.js";

const OFFSET_EPSILON = 1e-9;

function assertFinite(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
}

export class TimeOffsetSystem {
  constructor({
    minimumTransitionDuration = GAME_CONFIG.timeOffset.minimumTransitionDuration,
    maximumOffsetChangeRate = GAME_CONFIG.timeOffset.maximumOffsetChangeRate,
  } = {}) {
    if (
      !Number.isFinite(minimumTransitionDuration) ||
      minimumTransitionDuration < 0 ||
      !Number.isFinite(maximumOffsetChangeRate) ||
      maximumOffsetChangeRate <= 0
    ) {
      throw new RangeError("Time-offset transition settings must be finite and non-negative.");
    }

    this.minimumTransitionDuration = minimumTransitionDuration;
    this.maximumOffsetChangeRate = maximumOffsetChangeRate;
    this.globalTime = 0;
    this.objects = new Map();
  }

  registerObject(id, options = {}) {
    if (typeof id !== "string" || id.trim().length === 0) {
      throw new TypeError("Time-controlled objects require a non-empty unique ID.");
    }
    if (!options || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError("Time-controlled object settings must be an object.");
    }
    if (this.objects.has(id)) {
      throw new Error(`Time-controlled object "${id}" is already registered.`);
    }

    const baseTimeline = options.baseTimeline ?? 0;
    const timeOffset = options.timeOffset ?? 0;
    const timeSpeed = options.timeSpeed ?? 1;
    assertFinite(baseTimeline, "Base timeline");
    assertFinite(timeOffset, "Time offset");
    if (!Number.isFinite(timeSpeed) || timeSpeed <= 0) {
      throw new RangeError("Time speed must be a finite positive number.");
    }

    this.objects.set(id, {
      id,
      baseTimeline,
      baseTimeOffset: timeOffset,
      baseTimeSpeed: timeSpeed,
      anchorGlobalTime: 0,
      anchorLocalTime: baseTimeline,
      timeOffset,
      targetOffset: timeOffset,
      timeSpeed,
      resumeSpeed: timeSpeed,
      paused: false,
      transition: null,
      queuedOffset: null,
    });
    return this.getObject(id);
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Global time delta must be a finite, non-negative number.");
    }

    this.globalTime += deltaTime;
    for (const object of this.objects.values()) {
      if (object.paused || !object.transition) {
        continue;
      }

      const transition = object.transition;
      transition.elapsed = Math.min(transition.duration, transition.elapsed + deltaTime);
      const progress = transition.duration === 0 ? 1 : transition.elapsed / transition.duration;
      object.timeOffset =
        transition.startOffset + (transition.targetOffset - transition.startOffset) * progress;
      if (progress >= 1) {
        object.timeOffset = transition.targetOffset;
        object.transition = null;
      }
    }
    return this.globalTime;
  }

  setOffset(id, offset, options = {}) {
    assertFinite(offset, "Time offset");
    const object = this.requireObject(id);
    const duration = this.getTransitionDuration(object.timeOffset, offset, options);
    object.targetOffset = offset;

    if (object.paused) {
      object.transition = null;
      object.queuedOffset = { targetOffset: offset, duration };
      return this.getObject(id);
    }

    object.queuedOffset = null;
    this.startTransition(object, offset, duration);
    return this.getObject(id);
  }

  setTimeSpeed(id, timeSpeed) {
    if (!Number.isFinite(timeSpeed) || timeSpeed <= 0) {
      throw new RangeError("Time speed must be a finite positive number.");
    }

    const object = this.requireObject(id);
    if (object.paused) {
      object.resumeSpeed = timeSpeed;
      return this.getObject(id);
    }

    object.anchorLocalTime = this.getLocalTime(object);
    object.anchorGlobalTime = this.globalTime;
    object.timeSpeed = timeSpeed;
    object.resumeSpeed = timeSpeed;
    return this.getObject(id);
  }

  pause(id) {
    const object = this.requireObject(id);
    if (object.paused) {
      return false;
    }

    object.anchorLocalTime = this.getLocalTime(object);
    object.anchorGlobalTime = this.globalTime;
    object.resumeSpeed = object.timeSpeed;
    object.timeSpeed = 0;
    object.paused = true;
    return true;
  }

  resume(id) {
    const object = this.requireObject(id);
    if (!object.paused) {
      return false;
    }

    object.anchorGlobalTime = this.globalTime;
    object.timeSpeed = object.resumeSpeed;
    object.paused = false;
    if (object.queuedOffset) {
      const queuedOffset = object.queuedOffset;
      object.queuedOffset = null;
      this.startTransition(object, queuedOffset.targetOffset, queuedOffset.duration);
    }
    return true;
  }

  reanchorLocalTimeToGlobal(id) {
    const object = this.requireObject(id);
    object.anchorLocalTime = this.globalTime;
    object.anchorGlobalTime = this.globalTime;
    return this.getObject(id);
  }

  reset(id, options = {}) {
    const object = this.requireObject(id);
    object.anchorLocalTime = this.getLocalTime(object);
    object.anchorGlobalTime = this.globalTime;
    object.timeSpeed = object.baseTimeSpeed;
    object.resumeSpeed = object.baseTimeSpeed;
    object.paused = false;
    object.transition = null;
    object.queuedOffset = null;
    return this.setOffset(id, object.baseTimeOffset, options);
  }

  resetAll() {
    this.globalTime = 0;
    for (const object of this.objects.values()) {
      object.anchorGlobalTime = 0;
      object.anchorLocalTime = object.baseTimeline;
      object.timeOffset = object.baseTimeOffset;
      object.targetOffset = object.baseTimeOffset;
      object.timeSpeed = object.baseTimeSpeed;
      object.resumeSpeed = object.baseTimeSpeed;
      object.paused = false;
      object.transition = null;
      object.queuedOffset = null;
    }
    return this.globalTime;
  }

  synchronize(ids, options = {}) {
    if (!Array.isArray(ids) || ids.length < 2 || new Set(ids).size !== ids.length) {
      throw new TypeError("Synchronizing timelines requires at least two unique object IDs.");
    }
    const objects = ids.map((id) => this.requireObject(id));
    const sharedEffectiveTime = this.getEffectiveTime(objects[0]);

    for (const object of objects) {
      const targetOffset = sharedEffectiveTime - this.getLocalTime(object);
      this.setOffset(object.id, targetOffset, options);
    }
    return sharedEffectiveTime;
  }

  getObject(id) {
    const object = this.requireObject(id);
    const effectiveTime = this.getEffectiveTime(object);
    const transitionProgress = object.transition
      ? object.transition.elapsed / object.transition.duration
      : 1;
    return Object.freeze({
      id: object.id,
      baseTimeline: object.baseTimeline,
      timeOffset: object.timeOffset,
      targetOffset: object.targetOffset,
      effectiveTime,
      timeSpeed: object.timeSpeed,
      paused: object.paused,
      state: this.getTimeState(object),
      isTransitioning: Boolean(object.transition),
      transitionProgress,
    });
  }

  getObjects() {
    return Array.from(this.objects.keys(), (id) => this.getObject(id));
  }

  getLocalTime(object) {
    return object.anchorLocalTime + (this.globalTime - object.anchorGlobalTime) * object.timeSpeed;
  }

  getEffectiveTime(object) {
    return this.getLocalTime(object) + object.timeOffset;
  }

  getTimeState(object) {
    if (object.paused) {
      return "paused";
    }
    if (object.timeOffset < -OFFSET_EPSILON) {
      return "advanced";
    }
    if (object.timeOffset > OFFSET_EPSILON) {
      return "delayed";
    }
    return Math.abs(object.timeSpeed - 1) < OFFSET_EPSILON ? "synchronized" : "normal";
  }

  getTransitionDuration(currentOffset, targetOffset, options) {
    if (!options || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError("Offset transition settings must be an object.");
    }
    if (options.duration !== undefined) {
      if (!Number.isFinite(options.duration) || options.duration < 0) {
        throw new RangeError("Offset transition duration must be finite and non-negative.");
      }
      return options.duration;
    }
    const difference = Math.abs(targetOffset - currentOffset);
    if (difference < OFFSET_EPSILON) {
      return 0;
    }
    return Math.max(this.minimumTransitionDuration, difference / this.maximumOffsetChangeRate);
  }

  startTransition(object, targetOffset, duration) {
    object.targetOffset = targetOffset;
    if (duration === 0 || Math.abs(targetOffset - object.timeOffset) < OFFSET_EPSILON) {
      object.timeOffset = targetOffset;
      object.transition = null;
      return;
    }

    object.transition = {
      startOffset: object.timeOffset,
      targetOffset,
      duration,
      elapsed: 0,
    };
  }

  requireObject(id) {
    const object = this.objects.get(id);
    if (!object) {
      throw new Error(`Time-controlled object "${id}" is not registered.`);
    }
    return object;
  }
}

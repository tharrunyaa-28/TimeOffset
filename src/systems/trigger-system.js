function assertId(id, name) {
  if (typeof id !== "string" || id.trim().length === 0) {
    throw new TypeError(`${name} requires a non-empty ID.`);
  }
}

export class TriggerSystem {
  constructor() {
    this.listeners = new Map();
    this.pendingEvents = [];
    this.isDispatching = false;
  }

  connect(sourceId, handler) {
    assertId(sourceId, "Trigger connections");
    if (typeof handler !== "function") {
      throw new TypeError("Trigger handlers must be functions.");
    }
    let handlers = this.listeners.get(sourceId);
    if (!handlers) {
      handlers = new Set();
      this.listeners.set(sourceId, handlers);
    }
    handlers.add(handler);
    return () => handlers.delete(handler);
  }

  emit(sourceId, payload = {}) {
    assertId(sourceId, "Trigger events");
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new TypeError("Trigger event payloads must be objects.");
    }
    const handlers = this.listeners.get(sourceId);
    if (!handlers?.size) {
      throw new Error(`Trigger "${sourceId}" has no registered handler.`);
    }
    this.pendingEvents.push({ sourceId, payload: Object.freeze({ ...payload }) });
    if (this.isDispatching) {
      return true;
    }

    this.isDispatching = true;
    try {
      while (this.pendingEvents.length > 0) {
        const event = this.pendingEvents.shift();
        const eventHandlers = this.listeners.get(event.sourceId);
        for (const eventHandler of Array.from(eventHandlers ?? [])) {
          eventHandler(event.payload);
        }
      }
    } finally {
      this.pendingEvents.length = 0;
      this.isDispatching = false;
    }
    return true;
  }
}

export class ProximityTrigger {
  constructor({ id, x, y, range }) {
    assertId(id, "Proximity triggers");
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(range) ||
      range < 0
    ) {
      throw new RangeError("Proximity trigger coordinates and range must be finite.");
    }
    this.id = id;
    this.x = x;
    this.y = y;
    this.range = range;
    this.isInside = false;
  }

  update(player) {
    if (
      !player ||
      !Number.isFinite(player.x) ||
      !Number.isFinite(player.y) ||
      !Number.isFinite(player.width) ||
      !Number.isFinite(player.height)
    ) {
      throw new TypeError("Proximity triggers require a player with finite bounds.");
    }
    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;
    const isInside = Math.hypot(centerX - this.x, centerY - this.y) <= this.range;
    const entered = isInside && !this.isInside;
    const exited = !isInside && this.isInside;
    this.isInside = isInside;
    return Object.freeze({ entered, exited, isInside });
  }
}

export class TimedActivationTrigger {
  constructor({ id, delay, onActivate }) {
    assertId(id, "Timed activation triggers");
    if (!Number.isFinite(delay) || delay < 0) {
      throw new RangeError("Timed activation delay must be finite and non-negative.");
    }
    if (typeof onActivate !== "function") {
      throw new TypeError("Timed activation triggers require an activation handler.");
    }
    this.id = id;
    this.delay = delay;
    this.onActivate = onActivate;
    this.elapsed = 0;
    this.isPending = false;
    this.payload = null;
  }

  schedule(payload = {}) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new TypeError("Timed activation payloads must be objects.");
    }
    if (this.isPending) {
      return false;
    }
    this.elapsed = 0;
    this.payload = Object.freeze({ ...payload });
    this.isPending = true;
    return true;
  }

  cancel() {
    if (!this.isPending) {
      return false;
    }
    this.isPending = false;
    this.elapsed = 0;
    this.payload = null;
    return true;
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Timed activation delta time must be finite and non-negative.");
    }
    if (!this.isPending) {
      return false;
    }
    this.elapsed += deltaTime;
    if (this.elapsed < this.delay) {
      return false;
    }
    const payload = this.payload;
    this.cancel();
    this.onActivate(payload);
    return true;
  }
}

export class ObjectiveTrigger {
  constructor({ id, conditions, mode = "all" }) {
    assertId(id, "Objective triggers");
    if (
      !Array.isArray(conditions) ||
      conditions.length === 0 ||
      conditions.some((condition) => typeof condition !== "string" || condition.trim().length === 0) ||
      new Set(conditions).size !== conditions.length
    ) {
      throw new TypeError("Objective triggers require unique, non-empty condition IDs.");
    }
    if (mode !== "all" && mode !== "any") {
      throw new TypeError('Objective trigger mode must be "all" or "any".');
    }
    this.id = id;
    this.conditions = [...conditions];
    this.mode = mode;
    this.isComplete = false;
  }

  update(conditionValues) {
    if (!conditionValues || typeof conditionValues !== "object" || Array.isArray(conditionValues)) {
      throw new TypeError("Objective trigger conditions must be provided as an object.");
    }
    if (this.isComplete) {
      return false;
    }
    const matches = this.conditions.map((condition) => conditionValues[condition] === true);
    const isSatisfied =
      this.mode === "all" ? matches.every(Boolean) : matches.some(Boolean);
    if (!isSatisfied) {
      return false;
    }
    this.isComplete = true;
    return true;
  }

  reset() {
    this.isComplete = false;
  }
}

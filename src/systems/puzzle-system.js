function assertTolerance(tolerance, name) {
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new RangeError(`${name} must be finite and non-negative.`);
  }
}

export function isWithinTolerance(value, target, tolerance) {
  if (!Number.isFinite(value) || !Number.isFinite(target)) {
    throw new TypeError("Puzzle comparison values must be finite numbers.");
  }
  assertTolerance(tolerance, "Puzzle tolerance");
  return Math.abs(value - target) <= tolerance;
}

export function areObjectsSynchronized(objects, toleranceSeconds) {
  assertTolerance(toleranceSeconds, "Synchronization tolerance");
  if (!Array.isArray(objects) || objects.length < 2) {
    throw new TypeError("Synchronization requires at least two time-controlled objects.");
  }

  const ids = new Set();
  let minimumTime = Number.POSITIVE_INFINITY;
  let maximumTime = Number.NEGATIVE_INFINITY;
  for (const object of objects) {
    const effectiveTime = object?.timeline?.effectiveTime;
    if (
      !object ||
      typeof object.id !== "string" ||
      object.id.length === 0 ||
      ids.has(object.id) ||
      !Number.isFinite(effectiveTime)
    ) {
      throw new TypeError("Synchronization objects must have unique IDs and finite effective times.");
    }
    ids.add(object.id);
    minimumTime = Math.min(minimumTime, effectiveTime);
    maximumTime = Math.max(maximumTime, effectiveTime);
  }
  return maximumTime - minimumTime <= toleranceSeconds;
}

export class PuzzleSystem {
  constructor({ objectives, onObjectiveComplete = () => {} }) {
    if (
      !Array.isArray(objectives) ||
      objectives.length === 0 ||
      objectives.some(
        (objective) =>
          !objective ||
          typeof objective.id !== "string" ||
          objective.id.trim().length === 0 ||
          typeof objective.name !== "string" ||
          objective.name.trim().length === 0 ||
          typeof objective.validate !== "function",
      ) ||
      new Set(objectives.map(({ id }) => id)).size !== objectives.length
    ) {
      throw new TypeError("Puzzle systems require uniquely identified objective validators.");
    }
    const objectiveIds = new Set(objectives.map(({ id }) => id));
    for (const [index, objective] of objectives.entries()) {
      const dependencies = objective.dependsOn ?? [];
      if (
        !Array.isArray(dependencies) ||
        dependencies.some(
          (dependency) =>
            typeof dependency !== "string" ||
            !objectiveIds.has(dependency) ||
            dependency === objective.id,
        ) ||
        new Set(dependencies).size !== dependencies.length ||
        dependencies.some(
          (dependency) =>
            objectives.findIndex(({ id }) => id === dependency) >= index,
        )
      ) {
        throw new TypeError(
          `Puzzle objective "${objective.id}" must depend only on earlier unique objective IDs.`,
        );
      }
    }
    if (typeof onObjectiveComplete !== "function") {
      throw new TypeError("Puzzle completion callback must be a function.");
    }

    this.objectives = objectives.map(({ id, name, validate, dependsOn = [] }) => ({
      id,
      name,
      validate,
      dependsOn: [...dependsOn],
      isComplete: false,
    }));
    this.onObjectiveComplete = onObjectiveComplete;
  }

  update(context) {
    if (!context || typeof context !== "object" || Array.isArray(context)) {
      throw new TypeError("Puzzle validation requires a context object.");
    }
    const completedAtStart = new Set(
      this.objectives.filter(({ isComplete }) => isComplete).map(({ id }) => id),
    );
    for (const objective of this.objectives) {
      if (
        objective.isComplete ||
        objective.dependsOn.some((dependency) => !completedAtStart.has(dependency))
      ) {
        continue;
      }
      const isSatisfied = objective.validate(context);
      if (typeof isSatisfied !== "boolean") {
        throw new TypeError(`Puzzle objective "${objective.id}" must return a boolean.`);
      }
      if (isSatisfied) {
        objective.isComplete = true;
        this.onObjectiveComplete(this.getStatus(), objective.id);
      }
    }
    return this.getStatus();
  }

  getStatus() {
    const objectives = this.objectives.map(({ id, name, isComplete }) =>
      Object.freeze({ id, name, isComplete }),
    );
    const completedCount = objectives.filter(({ isComplete }) => isComplete).length;
    return Object.freeze({
      objectives: Object.freeze(objectives),
      completedCount,
      totalCount: objectives.length,
      isComplete: completedCount === objectives.length,
    });
  }

  reset() {
    for (const objective of this.objectives) {
      objective.isComplete = false;
    }
    return this.getStatus();
  }
}

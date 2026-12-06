function assertFinite(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
}

function assertPositive(value, name) {
  assertFinite(value, name);
  if (value <= 0) {
    throw new RangeError(`${name} must be greater than zero.`);
  }
}

function assertNonNegative(value, name) {
  assertFinite(value, name);
  if (value < 0) {
    throw new RangeError(`${name} must be non-negative.`);
  }
}

function positiveModulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

export function getPingPongProgress(effectiveTime, movementDuration, waitingDuration = 0) {
  assertFinite(effectiveTime, "Effective time");
  const cycleDuration = getPingPongCycleDuration(movementDuration, waitingDuration);

  let cyclePosition = positiveModulo(effectiveTime, cycleDuration);
  if (cyclePosition < movementDuration) {
    return cyclePosition / movementDuration;
  }

  cyclePosition -= movementDuration;
  if (cyclePosition < waitingDuration) {
    return 1;
  }

  cyclePosition -= waitingDuration;
  if (cyclePosition < movementDuration) {
    return 1 - cyclePosition / movementDuration;
  }
  return 0;
}

export function getPingPongCycleDuration(movementDuration, waitingDuration = 0) {
  assertPositive(movementDuration, "Movement duration");
  assertNonNegative(waitingDuration, "Waiting duration");

  const cycleDuration = 2 * (movementDuration + waitingDuration);
  if (!Number.isFinite(cycleDuration)) {
    throw new RangeError("Movement cycle duration must be finite.");
  }
  return cycleDuration;
}

export function getActivationCycleDuration(
  activationDelay,
  activationDuration,
  deactivationDelay,
) {
  assertNonNegative(activationDelay, "Activation delay");
  assertPositive(activationDuration, "Activation duration");
  assertNonNegative(deactivationDelay, "Deactivation delay");

  const cycleDuration = activationDuration + deactivationDelay;
  if (!Number.isFinite(cycleDuration)) {
    throw new RangeError("Activation cycle duration must be finite.");
  }
  return cycleDuration;
}

export function isActiveDuringCycle(
  effectiveTime,
  activationDelay,
  activationDuration,
  deactivationDelay,
) {
  assertFinite(effectiveTime, "Effective time");
  const cycleDuration = getActivationCycleDuration(
    activationDelay,
    activationDuration,
    deactivationDelay,
  );
  if (effectiveTime < activationDelay) {
    return false;
  }

  return positiveModulo(effectiveTime - activationDelay, cycleDuration) < activationDuration;
}

import assert from "node:assert/strict";
import test from "node:test";
import { TimeHazard } from "../src/entities/time-hazard.js";
import { TimeOffsetSystem } from "../src/systems/time-offset-system.js";

function createHazard(system, overrides = {}) {
  return new TimeHazard({
    id: "test-hazard",
    displayName: "Test hazard",
    timeOffsetSystem: system,
    x: 100,
    y: 200,
    width: 20,
    height: 12,
    movementDistance: 80,
    movementDuration: 2,
    activationDelay: 2,
    warningDuration: 0.5,
    activationDuration: 1,
    deactivationDelay: 2,
    ...overrides,
  });
}

test("temporal hazard has visible warning windows before each predictable active cycle", () => {
  const system = new TimeOffsetSystem();
  const hazard = createHazard(system);

  assert.equal(hazard.isDangerous, false);
  assert.equal(hazard.isWarning, false);

  system.update(1.5);
  hazard.update();
  assert.equal(hazard.isWarning, true);

  system.update(0.5);
  hazard.update();
  assert.equal(hazard.isDangerous, true);
  assert.equal(hazard.isWarning, false);

  system.update(1);
  hazard.update();
  assert.equal(hazard.isDangerous, false);
  assert.equal(hazard.isWarning, false);

  system.update(1.5);
  hazard.update();
  assert.equal(hazard.isWarning, true);

  system.update(0.5);
  hazard.update();
  assert.equal(hazard.isDangerous, true);
});

test("hazard offsets are independent and movement bounds follow its local timeline", () => {
  const system = new TimeOffsetSystem();
  const first = createHazard(system, { id: "first-hazard" });
  const second = createHazard(system, { id: "second-hazard" });

  system.setOffset(first.id, 1.5, { duration: 0 });
  first.update();
  second.update();
  assert.equal(first.isWarning, true);
  assert.equal(second.isWarning, false);

  system.update(1);
  first.update();
  second.update();
  assert.equal(first.isDangerous, true);
  assert.equal(second.isWarning, false);
  assert.equal(first.bounds.x, first.x);
  assert.equal(first.bounds.y, first.y);
  assert.equal(first.x, 160);
  assert.equal(second.x, 140);
});

test("hazard rendering identifies its warning state and rejects unsafe timing settings", () => {
  const system = new TimeOffsetSystem();
  const hazard = createHazard(system);
  const labels = [];
  const renderer = {
    drawLine() {},
    drawRectangle() {},
    drawText(text) {
      labels.push(text);
    },
  };

  system.update(1.5);
  hazard.update();
  hazard.render(renderer);
  assert.ok(labels.includes("TIME HAZARD / WARNING"));

  assert.throws(
    () => createHazard(new TimeOffsetSystem(), { warningDuration: 1.1 }),
    /warning duration/i,
  );
  assert.throws(
    () => createHazard(new TimeOffsetSystem(), { axis: "z" }),
    /movement axis/i,
  );
});

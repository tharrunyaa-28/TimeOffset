import assert from "node:assert/strict";
import test from "node:test";
import { SwitchSequence } from "../src/systems/switch-sequence.js";

test("switch sequence accepts only the expected control and resets cleanly", () => {
  const sequence = new SwitchSequence({
    id: "ordered-switches",
    switchIds: ["switch-a", "switch-b", "switch-c"],
  });

  assert.equal(sequence.expectedSwitchId, "switch-a");
  assert.equal(sequence.activate("switch-b").accepted, false);
  assert.equal(sequence.currentStep, 0);
  assert.equal(sequence.activate("switch-a").accepted, true);
  assert.equal(sequence.expectedSwitchId, "switch-b");
  sequence.activate("switch-b");
  assert.equal(sequence.activate("switch-c").isComplete, true);
  assert.equal(sequence.expectedSwitchId, null);
  assert.equal(sequence.activate("switch-a").accepted, false);

  sequence.reset();
  assert.equal(sequence.currentStep, 0);
  assert.equal(sequence.isComplete, false);
  assert.throws(
    () => new SwitchSequence({ id: "bad", switchIds: ["same", "same"] }),
    /unique/i,
  );
});

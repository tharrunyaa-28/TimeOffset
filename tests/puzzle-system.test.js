import assert from "node:assert/strict";
import test from "node:test";
import {
  areObjectsSynchronized,
  isWithinTolerance,
  PuzzleSystem,
} from "../src/systems/puzzle-system.js";
import { drawPuzzleStatus } from "../src/ui/puzzle-status.js";

test("puzzle comparisons apply inclusive tolerances to positions and local times", () => {
  assert.equal(isWithinTolerance(406, 406, 2), true);
  assert.equal(isWithinTolerance(408, 406, 2), true);
  assert.equal(isWithinTolerance(408.01, 406, 2), false);

  const platform = { id: "platform", timeline: { effectiveTime: 4.25 } };
  const door = { id: "door", timeline: { effectiveTime: 4 } };
  assert.equal(areObjectsSynchronized([platform, door], 0.25), true);
  door.timeline.effectiveTime = 3.99;
  assert.equal(areObjectsSynchronized([platform, door], 0.25), false);
  assert.throws(() => areObjectsSynchronized([platform], 0.25), /at least two/i);
  assert.throws(
    () => areObjectsSynchronized([platform, { ...platform }], 0.25),
    /unique IDs/i,
  );
  assert.throws(() => isWithinTolerance(1, 2, -1), /non-negative/i);
});

test("puzzle objectives complete once, report aggregate progress, and reset", () => {
  const completed = [];
  let platformReady = false;
  let synchronizationReady = false;
  const puzzle = new PuzzleSystem({
    objectives: [
      {
        id: "power-platform",
        name: "Power platform",
        validate: () => platformReady,
      },
      {
        id: "synchronize",
        name: "Synchronize objects",
        validate: () => synchronizationReady,
      },
    ],
    onObjectiveComplete: (status, objectiveId) =>
      completed.push([status.completedCount, objectiveId]),
  });

  assert.equal(puzzle.update({}).completedCount, 0);
  platformReady = true;
  assert.equal(puzzle.update({}).completedCount, 1);
  assert.equal(puzzle.update({}).completedCount, 1);
  synchronizationReady = true;
  assert.equal(puzzle.update({}).isComplete, true);
  assert.deepEqual(completed, [
    [1, "power-platform"],
    [2, "synchronize"],
  ]);
  assert.equal(puzzle.reset().isComplete, false);
  assert.equal(puzzle.update({}).isComplete, true);
  assert.equal(completed.length, 4);
});

test("dependent puzzle objectives advance in order across updates", () => {
  let firstReady = false;
  const puzzle = new PuzzleSystem({
    objectives: [
      { id: "sequence", name: "Complete sequence", validate: () => firstReady },
      {
        id: "alignment",
        name: "Align streams",
        dependsOn: ["sequence"],
        validate: () => true,
      },
    ],
  });

  assert.equal(puzzle.update({}).completedCount, 0);
  firstReady = true;
  assert.equal(puzzle.update({}).completedCount, 1);
  assert.equal(puzzle.update({}).isComplete, true);
  assert.throws(
    () =>
      new PuzzleSystem({
        objectives: [
          {
            id: "first",
            name: "First",
            dependsOn: ["second"],
            validate: () => true,
          },
          { id: "second", name: "Second", validate: () => true },
        ],
      }),
    /earlier/i,
  );
});

test("puzzle status feedback distinguishes waiting, ready, and unlocked states", () => {
  const labels = [];
  const renderer = {
    drawRectangle() {},
    drawText(text) {
      labels.push(text);
    },
  };
  const status = {
    objectives: [
      { id: "power", name: "POWER PLATFORM", isComplete: true },
      { id: "sync", name: "SYNCHRONIZE OBJECTS", isComplete: false },
    ],
    completedCount: 1,
    totalCount: 2,
    isComplete: false,
  };

  drawPuzzleStatus(renderer, status, 0.25, false);
  assert.ok(labels.includes("SYNC WINDOW / WAITING"));
  assert.ok(labels.includes("EXIT / LOCKED   1/2"));

  labels.length = 0;
  status.objectives[1].isComplete = true;
  status.completedCount = 2;
  status.isComplete = true;
  drawPuzzleStatus(renderer, status, 0.25, true);
  assert.ok(labels.includes("SYNC WINDOW / ALIGNED"));
  assert.ok(labels.includes("EXIT / UNLOCKED   2/2"));
});

import assert from "node:assert/strict";
import test from "node:test";
import { ProgressManager } from "../src/core/progress-manager.js";
import { StateManager } from "../src/core/state-manager.js";
import { NavigationState } from "../src/states/navigation-states.js";

function createStorage(initial = null) {
  const values = new Map(initial ? [["time-offset-progress", initial]] : []);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

test("progress manager unlocks levels sequentially and persists completion", () => {
  const storage = createStorage();
  const progress = new ProgressManager({ storage });
  assert.equal(progress.isUnlocked("time-basics"), true);
  assert.equal(progress.isUnlocked("synchronization"), false);

  progress.completeLevel("time-basics", "synchronization");
  assert.equal(progress.isCompleted("time-basics"), true);
  assert.equal(progress.isUnlocked("synchronization"), true);

  const restored = new ProgressManager({ storage });
  assert.equal(restored.isCompleted("time-basics"), true);
  assert.equal(restored.isUnlocked("synchronization"), true);
});

test("progress reset restores only the first level unlock", () => {
  const progress = new ProgressManager({ storage: createStorage() });
  progress.completeLevel("time-basics", "synchronization");
  progress.completeLevel("synchronization", "sequence-vault");
  progress.reset();
  assert.deepEqual([...progress.completedLevelIds], []);
  assert.deepEqual([...progress.unlockedLevelIds], ["time-basics"]);
});

test("navigation state manager switches overlays and restores title", () => {
  const titleScreen = { hidden: true };
  const levelSelectScreen = { hidden: true };
  const manager = new StateManager();
  const title = new NavigationState({ screen: titleScreen });
  const levelSelect = new NavigationState({ screen: levelSelectScreen });
  manager.register("MAIN_MENU", title);
  manager.register("LEVEL_SELECT", levelSelect);

  manager.change("LEVEL_SELECT", {});
  assert.equal(levelSelectScreen.hidden, false);
  assert.equal(titleScreen.hidden, true);
  manager.change("MAIN_MENU", {});
  assert.equal(levelSelectScreen.hidden, true);
  assert.equal(titleScreen.hidden, false);
});

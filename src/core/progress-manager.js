export class ProgressManager {
  constructor({ storage = globalThis.localStorage ?? null, key = "time-offset-progress" } = {}) {
    this.storage = storage;
    this.key = key;
    this.unlockedLevelIds = new Set(["time-basics"]);
    this.completedLevelIds = new Set();
    this.load();
  }

  load() {
    if (!this.storage) return false;
    try {
      const data = JSON.parse(this.storage.getItem(this.key));
      if (!Array.isArray(data?.unlockedLevelIds) || !Array.isArray(data?.completedLevelIds)) return false;
      this.unlockedLevelIds = new Set(data.unlockedLevelIds);
      this.completedLevelIds = new Set(data.completedLevelIds);
      this.unlockedLevelIds.add("time-basics");
      return true;
    } catch {
      return false;
    }
  }

  save() {
    if (!this.storage) return false;
    try {
      this.storage.setItem(this.key, JSON.stringify({
        unlockedLevelIds: [...this.unlockedLevelIds],
        completedLevelIds: [...this.completedLevelIds],
      }));
      return true;
    } catch {
      return false;
    }
  }

  isUnlocked(levelId) {
    return this.unlockedLevelIds.has(levelId);
  }

  isCompleted(levelId) {
    return this.completedLevelIds.has(levelId);
  }

  completeLevel(levelId, nextLevelId = null) {
    if (typeof levelId !== "string" || levelId.length === 0) throw new TypeError("A level ID is required.");
    this.completedLevelIds.add(levelId);
    if (nextLevelId) this.unlockedLevelIds.add(nextLevelId);
    this.save();
  }

  reset() {
    this.unlockedLevelIds = new Set(["time-basics"]);
    this.completedLevelIds.clear();
    this.save();
  }
}

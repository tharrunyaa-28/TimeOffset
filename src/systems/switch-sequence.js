export class SwitchSequence {
  constructor({ id, switchIds }) {
    if (typeof id !== "string" || id.trim().length === 0) {
      throw new TypeError("Switch sequences require a non-empty ID.");
    }
    if (
      !Array.isArray(switchIds) ||
      switchIds.length === 0 ||
      switchIds.some((switchId) => typeof switchId !== "string" || switchId.trim().length === 0) ||
      new Set(switchIds).size !== switchIds.length
    ) {
      throw new TypeError("Switch sequences require unique, non-empty switch IDs.");
    }

    this.id = id;
    this.switchIds = [...switchIds];
    this.currentStep = 0;
  }

  get expectedSwitchId() {
    return this.switchIds[this.currentStep] ?? null;
  }

  get isComplete() {
    return this.currentStep === this.switchIds.length;
  }

  activate(switchId) {
    if (typeof switchId !== "string" || switchId.trim().length === 0) {
      throw new TypeError("Switch sequence activations require a non-empty switch ID.");
    }
    if (this.isComplete || switchId !== this.expectedSwitchId) {
      return Object.freeze({
        accepted: false,
        isComplete: this.isComplete,
        expectedSwitchId: this.expectedSwitchId,
        currentStep: this.currentStep,
      });
    }

    this.currentStep += 1;
    return Object.freeze({
      accepted: true,
      isComplete: this.isComplete,
      expectedSwitchId: this.expectedSwitchId,
      currentStep: this.currentStep,
    });
  }

  reset() {
    this.currentStep = 0;
  }
}

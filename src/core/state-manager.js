export class StateManager {
  constructor() {
    this.states = new Map();
    this.currentName = null;
    this.currentState = null;
  }

  register(name, state) {
    if (!name || !state || typeof state !== "object") {
      throw new TypeError("A state name and state object are required.");
    }
    if (this.states.has(name)) {
      throw new Error(`State "${name}" is already registered.`);
    }

    this.states.set(name, state);
  }

  change(name, context) {
    const nextState = this.states.get(name);
    if (!nextState) {
      throw new Error(`State "${name}" is not registered.`);
    }
    if (this.currentState === nextState) {
      return false;
    }

    this.currentState?.exit?.(context);
    this.currentName = name;
    this.currentState = nextState;
    this.currentState.enter?.(context);
    return true;
  }

  update(deltaTime, context) {
    this.currentState?.update?.(deltaTime, context);
  }

  render(renderer, context) {
    this.currentState?.render?.(renderer, context);
  }
}

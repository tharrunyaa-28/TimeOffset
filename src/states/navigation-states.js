export class NavigationState {
  constructor({ screen, onEnter = null }) {
    if (!screen || !("hidden" in screen)) throw new TypeError("Navigation states require a visible screen.");
    this.screen = screen;
    this.onEnter = onEnter;
  }
  enter(context) {
    this.screen.hidden = false;
    this.onEnter?.(context);
  }
  exit() {
    this.screen.hidden = true;
  }
  update() {}
  render() {}
}

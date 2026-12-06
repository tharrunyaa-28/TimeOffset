import { GAME_CONFIG } from "../config.js";
import { rectanglesOverlap } from "../systems/collision.js";

function assertSwitchOptions({ id, displayName, x, y, width, height }) {
  if (
    typeof id !== "string" ||
    id.trim().length === 0 ||
    typeof displayName !== "string" ||
    displayName.trim().length === 0
  ) {
    throw new TypeError("Interactive switches require an ID and display name.");
  }
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    width <= 0 ||
    !Number.isFinite(height) ||
    height <= 0
  ) {
    throw new RangeError("Interactive switch bounds must have finite positive dimensions.");
  }
}

class InteractiveSwitch {
  constructor(options) {
    assertSwitchOptions(options);
    this.id = options.id;
    this.displayName = options.displayName;
    this.x = options.x;
    this.y = options.y;
    this.width = options.width;
    this.height = options.height;
    this.isActive = false;
  }

  setActive(isActive) {
    if (typeof isActive !== "boolean") {
      throw new TypeError("Switch state must be a boolean.");
    }
    if (this.isActive === isActive) {
      return false;
    }
    this.isActive = isActive;
    return true;
  }

  render(renderer, { nearby = false } = {}) {
    const color = this.isActive ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.orange;
    renderer.drawRectangle(
      this.x,
      this.y,
      this.width,
      this.height,
      GAME_CONFIG.colors.facilityMachine,
      color,
      2,
    );
    renderer.drawCircle(
      this.x + this.width / 2,
      this.y + this.height / 2,
      Math.min(11, this.height / 3),
      this.isActive ? color : null,
      color,
      2,
    );
    renderer.drawText(
      `${this.displayName.toUpperCase()} / ${this.isActive ? "ACTIVE" : "IDLE"}`,
      this.x + this.width / 2,
      this.y - 9,
      color,
      "8px monospace",
      "center",
    );
    if (nearby) {
      renderer.drawText(
        this.isActive ? "E / DEACTIVATE" : "E / ACTIVATE",
        this.x + this.width / 2,
        this.y + this.height + 16,
        GAME_CONFIG.colors.facilityText,
        "8px monospace",
        "center",
      );
    }
  }
}

export class ManualSwitch extends InteractiveSwitch {
  constructor(options) {
    const { cooldown = 0.4, interactionRange = 128 } = options;
    if (!Number.isFinite(cooldown) || cooldown < 0) {
      throw new RangeError("Manual switch cooldown must be finite and non-negative.");
    }
    if (!Number.isFinite(interactionRange) || interactionRange < 0) {
      throw new RangeError("Manual switch interaction range must be finite and non-negative.");
    }
    super(options);
    this.cooldown = cooldown;
    this.interactionRange = interactionRange;
    this.cooldownRemaining = 0;
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Manual switch delta time must be finite and non-negative.");
    }
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaTime);
  }

  interact() {
    if (this.cooldownRemaining > 0) {
      return false;
    }
    this.cooldownRemaining = this.cooldown;
    return this.setActive(!this.isActive);
  }

  reset() {
    this.cooldownRemaining = 0;
    return this.setActive(false);
  }
}

export class PressureSwitch extends InteractiveSwitch {
  update(player) {
    if (
      !player ||
      !Number.isFinite(player.x) ||
      !Number.isFinite(player.y) ||
      !Number.isFinite(player.width) ||
      !Number.isFinite(player.height)
    ) {
      throw new TypeError("Pressure switches require a player with finite bounds.");
    }
    return this.setActive(
      rectanglesOverlap(this, {
        x: player.x,
        y: player.y,
        width: player.width,
        height: player.height,
      }),
    );
  }

  render(renderer, { nearby = false } = {}) {
    const color = this.isActive ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.orange;
    renderer.drawRectangle(
      this.x,
      this.y,
      this.width,
      this.height,
      this.isActive ? color : GAME_CONFIG.colors.facilityMachine,
      color,
      2,
    );
    renderer.drawText(
      `PRESSURE PLATE / ${this.isActive ? "PRESSED" : "IDLE"}`,
      this.x + this.width / 2,
      this.y - 9,
      color,
      "8px monospace",
      "center",
    );
    if (nearby && !this.isActive) {
      renderer.drawText(
        "STEP HERE",
        this.x + this.width / 2,
        this.y + this.height + 16,
        GAME_CONFIG.colors.facilityText,
        "8px monospace",
        "center",
      );
    }
  }
}

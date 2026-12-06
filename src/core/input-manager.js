import { GAME_CONFIG } from "../config.js";

const gameplayKeys = new Set([
  ...GAME_CONFIG.controls.moveLeft,
  ...GAME_CONFIG.controls.moveRight,
  ...GAME_CONFIG.controls.jump,
]);

export class InputManager {
  constructor({ canvas, target = globalThis.window }) {
    if (!canvas || typeof canvas.addEventListener !== "function") {
      throw new TypeError("InputManager requires a Canvas event target.");
    }
    if (!target || typeof target.addEventListener !== "function") {
      throw new TypeError("InputManager requires a window event target.");
    }

    this.canvas = canvas;
    this.target = target;
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.pointer = { x: 0, y: 0, inside: false, down: false, pressed: false };
    this.pointerPosition = { x: 0, y: 0, inside: false };
    this.attached = false;

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
    this.onBlur = this.clear.bind(this);
  }

  attach() {
    if (this.attached) {
      return false;
    }

    this.target.addEventListener("keydown", this.onKeyDown);
    this.target.addEventListener("keyup", this.onKeyUp);
    this.target.addEventListener("blur", this.onBlur);
    this.target.addEventListener("pointerup", this.onPointerUp);
    this.target.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    this.attached = true;
    return true;
  }

  detach() {
    if (!this.attached) {
      return false;
    }

    this.target.removeEventListener("keydown", this.onKeyDown);
    this.target.removeEventListener("keyup", this.onKeyUp);
    this.target.removeEventListener("blur", this.onBlur);
    this.target.removeEventListener("pointerup", this.onPointerUp);
    this.target.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.clear();
    this.attached = false;
    return true;
  }

  isKeyDown(key) {
    return this.keysDown.has(String(key).toLowerCase());
  }

  wasKeyPressed(key) {
    return this.keysPressed.has(String(key).toLowerCase());
  }

  isPointerDown() {
    return this.pointer.down;
  }

  wasPointerPressed() {
    return this.pointer.pressed;
  }

  getPointerPosition() {
    this.pointerPosition.x = this.pointer.x;
    this.pointerPosition.y = this.pointer.y;
    this.pointerPosition.inside = this.pointer.inside;
    return this.pointerPosition;
  }

  endFrame() {
    this.keysPressed.clear();
    this.pointer.pressed = false;
  }

  clear() {
    this.keysDown.clear();
    this.keysPressed.clear();
    this.pointer.down = false;
    this.pointer.pressed = false;
  }

  onKeyDown(event) {
    const key = String(event.key || "").toLowerCase();
    const code = String(event.code || "").toLowerCase();
    if (gameplayKeys.has(key) && event.target?.matches?.("[data-game-input]")) {
      event.preventDefault();
    }
    if (!event.repeat) {
      if (key) this.keysPressed.add(key);
      if (code) this.keysPressed.add(code);
    }
    if (key) this.keysDown.add(key);
    if (code) this.keysDown.add(code);
  }

  onKeyUp(event) {
    this.keysDown.delete(String(event.key || "").toLowerCase());
    this.keysDown.delete(String(event.code || "").toLowerCase());
  }

  onPointerMove(event) {
    this.updatePointerPosition(event);
  }

  onPointerDown(event) {
    this.updatePointerPosition(event);
    this.pointer.down = true;
    this.pointer.pressed = true;
  }

  onPointerUp() {
    this.pointer.down = false;
  }

  onPointerLeave() {
    this.pointer.inside = false;
  }

  updatePointerPosition(event) {
    const bounds = this.canvas.getBoundingClientRect();
    const width = this.canvas.width || bounds.width;
    const height = this.canvas.height || bounds.height;
    this.pointer.x = bounds.width > 0 ? ((event.clientX - bounds.left) * width) / bounds.width : 0;
    this.pointer.y = bounds.height > 0 ? ((event.clientY - bounds.top) * height) / bounds.height : 0;
    this.pointer.inside =
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom;
  }
}

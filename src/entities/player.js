import { GAME_CONFIG } from "../config.js";

function hasKey(input, keys, query) {
  for (const key of keys) {
    if (input[query](key)) {
      return true;
    }
  }
  return false;
}

export class Player {
  constructor() {
    const config = GAME_CONFIG.player;
    this.width = config.width;
    this.height = config.height;
    this.x = config.startX;
    this.y = config.floorY - this.height;
    this.velocityX = 0;
    this.velocityY = 0;
    this.facing = 1;
    this.state = "idle";
    this.isGrounded = true;
    this.animationTime = 0;
    this.interactionMessage = "";
    this.interactionFeedbackTime = 0;
    this.deviceActiveTime = 0;
    this.interactionColor = GAME_CONFIG.colors.green;
  }

  update(deltaTime, input) {
    const config = GAME_CONFIG.player;
    const controls = GAME_CONFIG.controls;
    const movingLeft = hasKey(input, controls.moveLeft, "isKeyDown");
    const movingRight = hasKey(input, controls.moveRight, "isKeyDown");
    const direction = Number(movingRight) - Number(movingLeft);

    this.velocityX = direction * config.moveSpeed;
    if (direction !== 0) {
      this.facing = direction;
    }

    this.x += this.velocityX * deltaTime;
    this.x = Math.max(config.minX, Math.min(this.x, config.maxX - this.width));
    if (
      (this.x === config.minX && direction < 0) ||
      (this.x === config.maxX - this.width && direction > 0)
    ) {
      this.velocityX = 0;
    }

    if (this.isGrounded && hasKey(input, controls.jump, "wasKeyPressed")) {
      this.velocityY = -config.jumpVelocity;
      this.isGrounded = false;
    }

    if (!this.isGrounded) {
      this.velocityY += config.gravity * deltaTime;
      this.y += this.velocityY * deltaTime;

      const floorPosition = config.floorY - this.height;
      if (this.y >= floorPosition) {
        this.y = floorPosition;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    this.state = this.isGrounded
      ? this.velocityX === 0
        ? "idle"
        : "walking"
      : this.velocityY < 0
        ? "jumping"
        : "falling";
    this.animationTime += deltaTime;
    this.interactionFeedbackTime = Math.max(0, this.interactionFeedbackTime - deltaTime);
    this.deviceActiveTime = Math.max(0, this.deviceActiveTime - deltaTime);

    if (this.interactionFeedbackTime === 0) {
      this.interactionMessage = "";
    }
  }

  interactWith(target) {
    if (
      !target ||
      !Number.isFinite(target.x) ||
      !Number.isFinite(target.y) ||
      !Number.isFinite(target.range) ||
      target.range < 0
    ) {
      throw new TypeError("Player interactions require a target position and non-negative range.");
    }

    const centerX = this.x + this.width / 2;
    const centerY = this.y + this.height / 2;
    const inRange = Math.hypot(centerX - target.x, centerY - target.y) <= target.range;

    this.interactionMessage = inRange ? "TIME DEVICE LINKED" : "NO DEVICE IN RANGE";
    this.interactionColor = inRange ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.hazard;
    this.interactionFeedbackTime = 1.5;
    this.deviceActiveTime = inRange ? 1.5 : 0;
    return inRange;
  }

  get deviceActive() {
    return this.deviceActiveTime > 0;
  }

  render(renderer) {
    const colors = GAME_CONFIG.colors;
    const bob = this.state === "idle" ? Math.sin(this.animationTime * 2.5) : 0;
    const stride = this.state === "walking" ? Math.sin(this.animationTime * 12) * 5 : 0;
    const drawY = this.y + bob;
    const centerX = this.x + this.width / 2;
    const groundY = GAME_CONFIG.player.floorY;
    const shoulderY = drawY + 31;
    const hipY = drawY + 45;
    const footY = this.state === "jumping" ? drawY + 51 : drawY + 55;
    const armSwing = this.state === "walking" ? stride * 0.75 : 0;
    const armPose = this.state === "jumping" ? -10 : this.state === "falling" ? 7 : 0;
    const backpackX = this.facing > 0 ? this.x + 2 : this.x + this.width - 9;

    renderer.drawCircle(centerX, groundY + 3, 17, "rgba(0, 0, 0, 0.28)");
    renderer.drawLine(centerX - 6, hipY, centerX - 7 - stride, footY, colors.playerTrim, 5);
    renderer.drawLine(centerX + 6, hipY, centerX + 7 + stride, footY, colors.playerTrim, 5);
    renderer.drawRectangle(centerX - 12 - stride, footY - 3, 10, 5, colors.playerSuit);
    renderer.drawRectangle(centerX + 3 + stride, footY - 3, 10, 5, colors.playerSuit);
    renderer.drawRectangle(backpackX, drawY + 28, 8, 17, colors.facilitySupport, colors.facilitySteel);
    renderer.drawRectangle(this.x + 7, drawY + 24, 20, 23, colors.playerSuit, colors.facilitySteel, 2);
    renderer.drawRectangle(this.x + 9, drawY + 29, 16, 5, colors.playerTrim);
    renderer.drawCircle(centerX, drawY + 13, 11, colors.facilityMachine, colors.playerTrim, 2);

    const visorX = this.facing > 0 ? centerX + 1 : centerX - 9;
    renderer.drawRectangle(visorX, drawY + 10, 8, 5, colors.accent);
    renderer.drawLine(
      this.facing > 0 ? this.x + 25 : this.x + 9,
      shoulderY,
      this.facing > 0 ? this.x + 30 : this.x + 4,
      shoulderY + armSwing + armPose,
      colors.playerTrim,
      4,
    );
    renderer.drawCircle(this.facing > 0 ? this.x + 30 : this.x + 4, shoulderY + armSwing + armPose, 3, colors.orange);

    if (this.interactionFeedbackTime > 0) {
      renderer.drawCircle(centerX, drawY + this.height / 2, 36, null, this.interactionColor, 2);
      renderer.drawText(
        this.interactionMessage,
        centerX,
        drawY - 14,
        this.interactionColor,
        "10px monospace",
        "center",
      );
    }
  }
}

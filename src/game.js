import { GAME_CONFIG } from "./config.js";

export class Game {
  constructor({ canvas, startButton, instructionsButton, instructionsScreen, backButton, titleScreen, status }) {
    this.canvas = canvas;
    this.startButton = startButton;
    this.instructionsButton = instructionsButton;
    this.instructionsScreen = instructionsScreen;
    this.backButton = backButton;
    this.titleScreen = titleScreen;
    this.status = status;
    this.context = canvas.getContext("2d");
    this.animationFrame = 0;
    this.startedAt = 0;
    this.isInitialized = false;

    if (!this.context) {
      throw new Error("Canvas 2D is not available in this browser.");
    }

    this.onStart = this.onStart.bind(this);
    this.onOpenInstructions = this.onOpenInstructions.bind(this);
    this.onCloseInstructions = this.onCloseInstructions.bind(this);
    this.render = this.render.bind(this);
  }

  initialize() {
    if (this.isInitialized) {
      return;
    }

    this.canvas.width = GAME_CONFIG.canvas.width;
    this.canvas.height = GAME_CONFIG.canvas.height;
    this.startButton.addEventListener("click", this.onStart);
    this.instructionsButton.addEventListener("click", this.onOpenInstructions);
    this.backButton.addEventListener("click", this.onCloseInstructions);
    this.startedAt = performance.now();
    this.isInitialized = true;
    this.animationFrame = requestAnimationFrame(this.render);
  }

  onStart() {
    this.status.textContent = "PLAYABLE LEVELS WILL ARRIVE IN A LATER PHASE.";
  }

  onOpenInstructions() {
    this.titleScreen.hidden = true;
    this.instructionsScreen.hidden = false;
    this.backButton.focus();
  }

  onCloseInstructions() {
    this.instructionsScreen.hidden = true;
    this.titleScreen.hidden = false;
    this.instructionsButton.focus();
  }

  render(now) {
    const elapsed = (now - this.startedAt) / 1000;
    this.drawBackdrop(elapsed);
    this.animationFrame = requestAnimationFrame(this.render);
  }

  drawBackdrop(elapsed) {
    const { width, height } = GAME_CONFIG.canvas;
    const context = this.context;
    const colors = GAME_CONFIG.colors;
    const pulse = 0.5 + Math.sin(elapsed * 0.7) * 0.5;

    context.clearRect(0, 0, width, height);
    context.fillStyle = colors.background;
    context.fillRect(0, 0, width, height);

    const glow = context.createRadialGradient(width * 0.5, height * 0.45, 10, width * 0.5, height * 0.45, width * 0.68);
    glow.addColorStop(0, "rgba(48, 89, 104, 0.42)");
    glow.addColorStop(1, "rgba(13, 20, 31, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    context.strokeStyle = colors.grid;
    context.lineWidth = 1;
    for (let x = 0; x <= width; x += 64) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = 0; y <= height; y += 64) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }

    const centerX = width * 0.5;
    const centerY = height * 0.47;
    context.save();
    context.translate(centerX, centerY);
    context.strokeStyle = `rgba(117, 230, 220, ${0.1 + pulse * 0.08})`;
    context.lineWidth = 1;
    for (let index = 0; index < 4; index += 1) {
      context.beginPath();
      context.ellipse(0, 0, 245 + index * 36, 82 + index * 27, -0.13, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();

    this.drawTimeline(centerX, height * 0.78, elapsed, colors.accent, 0.25);
    this.drawTimeline(centerX, height * 0.83, elapsed, colors.warm, 1.1);
    this.drawTimeline(centerX, height * 0.88, elapsed, "#a9a0ff", 2.0);
    this.drawCornerMarks(width, height);
  }

  drawTimeline(centerX, y, elapsed, color, phase) {
    const context = this.context;
    const halfWidth = 240;
    const position = ((elapsed * 38 + phase * 90) % (halfWidth * 2)) - halfWidth;

    context.strokeStyle = "rgba(183, 199, 215, 0.18)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(centerX - halfWidth, y);
    context.lineTo(centerX + halfWidth, y);
    context.stroke();

    context.fillStyle = color;
    context.globalAlpha = 0.72;
    for (let index = 0; index <= 8; index += 1) {
      const markerX = centerX - halfWidth + index * (halfWidth / 4);
      context.fillRect(markerX - 1, y - 4, 2, 8);
    }
    context.globalAlpha = 1;
    context.beginPath();
    context.arc(centerX + position, y, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = color;
    context.globalAlpha = 0.18;
    context.beginPath();
    context.arc(centerX + position, y, 12, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  drawCornerMarks(width, height) {
    const context = this.context;
    context.strokeStyle = "rgba(117, 230, 220, 0.42)";
    context.lineWidth = 2;
    const inset = 25;
    const length = 22;
    const corners = [
      [inset, inset, 1, 1],
      [width - inset, inset, -1, 1],
      [inset, height - inset, 1, -1],
      [width - inset, height - inset, -1, -1],
    ];

    for (const [x, y, xDirection, yDirection] of corners) {
      context.beginPath();
      context.moveTo(x + xDirection * length, y);
      context.lineTo(x, y);
      context.lineTo(x, y + yDirection * length);
      context.stroke();
    }
  }

  destroy() {
    if (!this.isInitialized) {
      return;
    }

    cancelAnimationFrame(this.animationFrame);
    this.startButton.removeEventListener("click", this.onStart);
    this.instructionsButton.removeEventListener("click", this.onOpenInstructions);
    this.backButton.removeEventListener("click", this.onCloseInstructions);
    this.isInitialized = false;
  }
}

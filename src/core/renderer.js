import { GAME_CONFIG } from "../config.js";

export class Renderer {
  constructor(canvas) {
    if (!canvas || typeof canvas.getContext !== "function") {
      throw new TypeError("Renderer requires a Canvas element.");
    }

    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    if (!this.context) {
      throw new Error("Canvas 2D is not available in this browser.");
    }

    this.width = GAME_CONFIG.canvas.width;
    this.height = GAME_CONFIG.canvas.height;
  }

  clear() {
    this.context.clearRect(0, 0, this.width, this.height);
  }

  render(timeSeconds) {
    this.drawBackdrop(timeSeconds);
  }

  drawBackdrop(timeSeconds) {
    const context = this.context;
    const { width, height } = this;
    const colors = GAME_CONFIG.colors;
    const pulse = 0.5 + Math.sin(timeSeconds * 0.7) * 0.5;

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

    this.drawTimeline(centerX, height * 0.78, timeSeconds, colors.accent, 0.25);
    this.drawTimeline(centerX, height * 0.83, timeSeconds, colors.warm, 1.1);
    this.drawTimeline(centerX, height * 0.88, timeSeconds, "#a9a0ff", 2);
    this.drawCornerMarks();
  }

  drawTimeline(centerX, y, timeSeconds, color, phase) {
    const context = this.context;
    const halfWidth = 240;
    const position = ((timeSeconds * 38 + phase * 90) % (halfWidth * 2)) - halfWidth;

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

  drawCornerMarks() {
    const context = this.context;
    const { width, height } = this;
    const inset = 25;
    const length = 22;
    const corners = [
      [inset, inset, 1, 1],
      [width - inset, inset, -1, 1],
      [inset, height - inset, 1, -1],
      [width - inset, height - inset, -1, -1],
    ];

    context.strokeStyle = "rgba(117, 230, 220, 0.42)";
    context.lineWidth = 2;
    for (const [x, y, xDirection, yDirection] of corners) {
      context.beginPath();
      context.moveTo(x + xDirection * length, y);
      context.lineTo(x, y);
      context.lineTo(x, y + yDirection * length);
      context.stroke();
    }
  }
}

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
    this.backgroundGradient = this.context.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      10,
      this.width * 0.5,
      this.height * 0.45,
      this.width * 0.68,
    );
    this.backgroundGradient.addColorStop(0, "rgba(48, 89, 104, 0.42)");
    this.backgroundGradient.addColorStop(1, "rgba(13, 20, 31, 0)");
  }

  resize() {
    const container = this.canvas.parentElement;
    if (!container) {
      return false;
    }

    const availableWidth = container.clientWidth;
    const availableHeight = container.clientHeight;
    if (!(availableWidth > 0) || !(availableHeight > 0)) {
      return false;
    }

    const scale = Math.min(availableWidth / this.width, availableHeight / this.height);
    const displayWidth = this.width * scale;
    const displayHeight = this.height * scale;
    this.canvas.style.width = `${displayWidth}px`;
    this.canvas.style.height = `${displayHeight}px`;
    this.canvas.style.left = `${(availableWidth - displayWidth) / 2}px`;
    this.canvas.style.top = `${(availableHeight - displayHeight) / 2}px`;
    return true;
  }

  clear() {
    this.context.clearRect(0, 0, this.width, this.height);
  }

  render(timeSeconds) {
    this.clear();
    this.drawBackdrop(timeSeconds);
    this.drawTemporaryArena();
  }

  drawRectangle(x, y, width, height, fillStyle, strokeStyle, lineWidth = 1) {
    const context = this.context;
    if (fillStyle) {
      context.fillStyle = fillStyle;
      context.fillRect(x, y, width, height);
    }
    if (strokeStyle) {
      context.strokeStyle = strokeStyle;
      context.lineWidth = lineWidth;
      context.strokeRect(x, y, width, height);
    }
  }

  drawCircle(x, y, radius, fillStyle, strokeStyle, lineWidth = 1) {
    const context = this.context;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    if (fillStyle) {
      context.fillStyle = fillStyle;
      context.fill();
    }
    if (strokeStyle) {
      context.strokeStyle = strokeStyle;
      context.lineWidth = lineWidth;
      context.stroke();
    }
  }

  drawLine(x1, y1, x2, y2, strokeStyle, lineWidth = 1) {
    const context = this.context;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.strokeStyle = strokeStyle;
    context.lineWidth = lineWidth;
    context.stroke();
  }

  drawText(text, x, y, fillStyle, font = "16px monospace", align = "left") {
    const context = this.context;
    context.fillStyle = fillStyle;
    context.font = font;
    context.textAlign = align;
    context.textBaseline = "alphabetic";
    context.fillText(text, x, y);
  }

  drawSprite(image, x, y, width, height) {
    if (!image || image.complete === false) {
      return false;
    }

    this.context.drawImage(image, x, y, width, height);
    return true;
  }

  drawBackdrop(timeSeconds) {
    const context = this.context;
    const { width, height } = this;
    const colors = GAME_CONFIG.colors;
    const pulse = 0.5 + Math.sin(timeSeconds * 0.7) * 0.5;

    context.fillStyle = colors.background;
    context.fillRect(0, 0, width, height);
    context.fillStyle = this.backgroundGradient;
    context.fillRect(0, 0, width, height);

    context.strokeStyle = colors.grid;
    context.lineWidth = 1;
    for (let x = 0; x <= width; x += 64) {
      this.drawLine(x, 0, x, height, colors.grid);
    }
    for (let y = 0; y <= height; y += 64) {
      this.drawLine(0, y, width, y, colors.grid);
    }

    const centerX = width * 0.5;
    const centerY = height * 0.47;
    context.save();
    context.translate(centerX, centerY);
    context.strokeStyle = colors.accent;
    context.globalAlpha = 0.1 + pulse * 0.08;
    context.lineWidth = 1;
    for (let index = 0; index < 4; index += 1) {
      context.beginPath();
      context.ellipse(0, 0, 245 + index * 36, 82 + index * 27, -0.13, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
    context.globalAlpha = 1;

    this.drawTimeline(centerX, height * 0.78, timeSeconds, colors.accent, 0.25);
    this.drawTimeline(centerX, height * 0.83, timeSeconds, colors.warm, 1.1);
    this.drawTimeline(centerX, height * 0.88, timeSeconds, "#a9a0ff", 2);
    this.drawCornerMarks();
  }

  drawTimeline(centerX, y, timeSeconds, color, phase) {
    const context = this.context;
    const halfWidth = 240;
    const position = ((timeSeconds * 38 + phase * 90) % (halfWidth * 2)) - halfWidth;

    this.drawLine(centerX - halfWidth, y, centerX + halfWidth, y, "rgba(183, 199, 215, 0.18)");

    context.fillStyle = color;
    context.globalAlpha = 0.72;
    for (let index = 0; index <= 8; index += 1) {
      const markerX = centerX - halfWidth + index * (halfWidth / 4);
      context.fillRect(markerX - 1, y - 4, 2, 8);
    }
    context.globalAlpha = 1;
    this.drawCircle(centerX + position, y, 4, color);
    context.globalAlpha = 0.18;
    this.drawCircle(centerX + position, y, 12, color);
    context.globalAlpha = 1;
  }

  drawCornerMarks() {
    const { width, height } = this;
    const inset = 25;
    const length = 22;
    const color = "rgba(117, 230, 220, 0.42)";

    this.drawLine(inset + length, inset, inset, inset, color, 2);
    this.drawLine(inset, inset, inset, inset + length, color, 2);
    this.drawLine(width - inset - length, inset, width - inset, inset, color, 2);
    this.drawLine(width - inset, inset, width - inset, inset + length, color, 2);
    this.drawLine(inset + length, height - inset, inset, height - inset, color, 2);
    this.drawLine(inset, height - inset, inset, height - inset - length, color, 2);
    this.drawLine(width - inset - length, height - inset, width - inset, height - inset, color, 2);
    this.drawLine(width - inset, height - inset, width - inset, height - inset - length, color, 2);
  }

  drawTemporaryArena() {
    const colors = GAME_CONFIG.colors;
    this.drawRectangle(38, 42, 1204, 636, null, colors.arenaBoundary, 2);
    this.drawRectangle(54, 600, 1172, 62, colors.arenaFloor, colors.arenaFloorEdge, 2);
    this.drawRectangle(54, 600, 1172, 6, colors.accent);
    this.drawRectangle(54, 42, 16, 558, colors.arenaWall, colors.arenaFloorEdge, 1);
    this.drawRectangle(1210, 42, 16, 558, colors.arenaWall, colors.arenaFloorEdge, 1);
    this.drawText("TEMPORARY TEST ARENA / PHASE 03", 86, 116, colors.arenaLabel, "14px monospace");
    this.drawText("LOGICAL BOUNDS / 1280 x 720", 86, 140, colors.arenaDetail, "11px monospace");
    this.drawLine(86, 572, 1194, 572, "rgba(117, 230, 220, 0.22)");
    this.drawCircle(640, 558, 12, "rgba(117, 230, 220, 0.12)", colors.accent, 2);
  }
}

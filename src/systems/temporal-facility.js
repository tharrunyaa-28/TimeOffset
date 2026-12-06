import { GAME_CONFIG } from "../config.js";
import { FACILITY_LAYOUT } from "./facility-collisions.js";

const colors = GAME_CONFIG.colors;

export function drawFacilityShell(renderer) {
  const floor = FACILITY_LAYOUT.floor;
  const { minX, maxX } = GAME_CONFIG.player;
  renderer.drawRectangle(38, 38, 1204, 644, "rgba(10, 19, 30, 0.56)", colors.facilityFrame, 3);
  renderer.drawRectangle(48, 48, 1184, 88, colors.facilityHeader, colors.facilitySteel, 2);
  renderer.drawRectangle(48, 136, 1184, 454, "rgba(12, 24, 37, 0.7)", colors.facilitySteel, 2);
  renderer.drawRectangle(floor.x, floor.y, floor.width, floor.height, colors.facilityFloor, colors.facilitySteel, 2);
  renderer.drawRectangle(floor.x, floor.y, floor.width, 7, colors.accent);

  renderer.drawLine(66, 122, 1214, 122, "rgba(117, 230, 220, 0.3)", 2);
  renderer.drawLine(minX, 152, minX, 576, colors.facilitySteel);
  renderer.drawLine(maxX, 152, maxX, 576, colors.facilitySteel);

  for (let index = 0; index < 12; index += 1) {
    const x = 82 + index * 100;
    renderer.drawLine(x, 600, x, 660, "rgba(123, 153, 170, 0.28)");
  }

  for (let index = 0; index < 8; index += 1) {
    const x = 95 + index * 145;
    renderer.drawRectangle(x, 62, 92, 48, "#1a2a3a", "#354e61", 1);
    renderer.drawLine(x + 10, 100, x + 82, 100, colors.facilitySteel);
  }

  renderer.drawText("TEMPORAL RESEARCH / SECTOR 01", 74, 82, colors.facilityText, "12px monospace");
  renderer.drawText("CHRONOLOGY CORE // FACILITY SYSTEMS ONLINE", 74, 103, colors.facilityMuted, "9px monospace");
  renderer.drawText("FLOOR BOUNDARY", 1110, 651, colors.facilityMuted, "9px monospace", "right");
}

export function drawPlatform(renderer, x, y, width, accent, label) {
  const support = FACILITY_LAYOUT.platformSupport;
  renderer.drawRectangle(
    x + support.leftInset,
    y + support.topOffset,
    support.width,
    support.height,
    colors.facilitySupport,
    colors.facilitySteel,
  );
  renderer.drawRectangle(
    x + width - support.rightInset,
    y + support.topOffset,
    support.width,
    support.height,
    colors.facilitySupport,
    colors.facilitySteel,
  );
  renderer.drawRectangle(
    x,
    y,
    width,
    FACILITY_LAYOUT.platformSurfaceHeight,
    colors.facilityPlatform,
    colors.facilitySteel,
    2,
  );
  renderer.drawRectangle(x, y, width, 5, accent);
  renderer.drawLine(x + 12, y + 18, x + width - 12, y + 18, "rgba(191, 212, 224, 0.2)");
  renderer.drawText(label, x + width / 2, y - 10, accent, "10px monospace", "center");
}

export function drawClockMachine(renderer, centerX, centerY, timeSeconds) {
  const outerRadius = 76;
  renderer.drawCircle(centerX, centerY, outerRadius, colors.facilityMachine, colors.facilitySteel, 3);
  renderer.drawCircle(centerX, centerY, 62, colors.facilityFace, colors.accent, 2);

  for (let index = 0; index < 16; index += 1) {
    const angle = (Math.PI * 2 * index) / 16;
    const innerRadius = index % 2 === 0 ? 77 : 70;
    const outerTickRadius = index % 2 === 0 ? 88 : 81;
    renderer.drawLine(
      centerX + Math.cos(angle) * innerRadius,
      centerY + Math.sin(angle) * innerRadius,
      centerX + Math.cos(angle) * outerTickRadius,
      centerY + Math.sin(angle) * outerTickRadius,
      colors.facilitySteel,
      index % 2 === 0 ? 3 : 1,
    );
  }

  renderer.drawCircle(centerX, centerY, 48, null, "rgba(117, 230, 220, 0.45)");
  renderer.drawLine(
    centerX,
    centerY,
    centerX + Math.cos(timeSeconds * 0.18) * 34,
    centerY + Math.sin(timeSeconds * 0.18) * 34,
    colors.accent,
    3,
  );
  renderer.drawLine(
    centerX,
    centerY,
    centerX + Math.cos(timeSeconds * 0.7) * 48,
    centerY + Math.sin(timeSeconds * 0.7) * 48,
    colors.purple,
    2,
  );
  renderer.drawCircle(centerX, centerY, 6, colors.facilityText);
  renderer.drawText("MASTER CLOCK", centerX, centerY + 105, colors.facilityText, "10px monospace", "center");
}

export function drawTimeDevice(renderer, x, y, accent, label, isActive = false) {
  const deviceColor = isActive ? colors.green : accent;
  renderer.drawRectangle(x - 8, y + 4, 16, 38, colors.facilitySupport, colors.facilitySteel);
  renderer.drawRectangle(x - 42, y - 38, 84, 42, colors.facilityMachine, deviceColor, 2);
  renderer.drawRectangle(x - 30, y - 30, 60, 7, deviceColor);
  renderer.drawCircle(x, y - 62, 24, colors.facilityFace, deviceColor, 3);
  renderer.drawCircle(x, y - 62, 9, deviceColor);
  renderer.drawLine(x, y - 62, x + 11, y - 69, colors.facilityText, 2);
  renderer.drawLine(x - 15, y - 3, x + 15, y - 3, colors.facilitySteel, 2);
  renderer.drawText(isActive ? "DEVICE LINKED" : label, x, y + 19, deviceColor, "9px monospace", "center");
}

export function drawTemporalBlock(renderer, x, y, accent, label) {
  renderer.drawRectangle(x, y, 56, 48, colors.facilityMachine, accent, 2);
  renderer.drawRectangle(x + 8, y + 8, 40, 32, "rgba(17, 29, 42, 0.8)", accent);
  renderer.drawCircle(x + 28, y + 24, 8, accent);
  renderer.drawText(label, x + 28, y - 9, accent, "9px monospace", "center");
}

export function drawSwitch(renderer, x, y) {
  renderer.drawRectangle(x + 30, y + 42, 18, 28, colors.facilitySupport, colors.facilitySteel);
  renderer.drawRectangle(x, y, 78, 42, colors.facilityMachine, colors.orange, 2);
  renderer.drawCircle(x + 39, y + 17, 11, colors.orange, colors.facilityText, 2);
  renderer.drawLine(x + 39, y + 4, x + 39, y + 17, colors.facilityText, 3);
  renderer.drawText("SWITCH", x + 39, y + 59, colors.orange, "9px monospace", "center");
}

export function drawExitDoor(renderer, x, y, width = 102, height = 250) {
  renderer.drawRectangle(x, y, width, height, colors.facilityMachine, colors.green, 4);
  renderer.drawRectangle(x + 12, y + 14, width - 24, height - 32, "#101c29", colors.facilitySteel, 2);
  renderer.drawLine(x + width / 2, y + 16, x + width / 2, y + height - 20, colors.facilitySteel);
  renderer.drawRectangle(x + 21, y + 34, width - 42, 8, colors.green);
  renderer.drawCircle(x + width - 29, y + 126, 5, colors.green);
  renderer.drawRectangle(x - 8, y + height, width + 16, 10, colors.facilitySteel);
  renderer.drawText("EXIT", x + width / 2, y - 12, colors.green, "12px monospace", "center");
}

export function drawTemporalFacility(
  renderer,
  timeSeconds,
  deviceActive = false,
  timeObjectsById = null,
) {
  drawFacilityShell(renderer);
  drawClockMachine(renderer, 640, 290, timeSeconds);

  renderer.drawCircle(192, 284, 54, "rgba(20, 35, 50, 0.7)", colors.facilitySteel, 2);
  renderer.drawCircle(192, 284, 36, null, colors.orange, 4);
  renderer.drawLine(192, 248, 192, 320, colors.facilitySteel, 2);
  renderer.drawLine(156, 284, 228, 284, colors.facilitySteel, 2);
  renderer.drawText("TURBINE HOUSING", 192, 354, colors.facilityMuted, "9px monospace", "center");

  for (const platform of FACILITY_LAYOUT.platforms) {
    const timePlatform = timeObjectsById?.get(platform.id);
    if (timePlatform) {
      timePlatform.render(renderer, platform.label);
    } else {
      drawPlatform(
        renderer,
        platform.x,
        platform.y,
        platform.width,
        colors[platform.color],
        platform.label,
      );
    }
  }

  drawTimeDevice(renderer, 390, 548, colors.accent, "TIME CONTROL", deviceActive);
  drawTemporalBlock(renderer, 218, 414, colors.accent, "SYNC");
  drawTemporalBlock(renderer, 594, 386, colors.orange, "DELAYED");
  drawTemporalBlock(renderer, 957, 414, colors.purple, "ADVANCED");
  const timedSwitch = timeObjectsById?.get("timed-switch");
  if (timedSwitch) {
    timedSwitch.render(renderer);
  } else {
    drawSwitch(renderer, 630, 520);
  }
  const door = FACILITY_LAYOUT.exitDoor;
  const timedDoor = timeObjectsById?.get("exit-door");
  if (timedDoor) {
    timedDoor.render(renderer);
  } else {
    drawExitDoor(renderer, door.x, door.y, door.width, door.height);
  }
  timeObjectsById?.get("moving-obstacle")?.render(renderer);
  timeObjectsById?.get("sweeping-time-hazard")?.render(renderer);
  timeObjectsById?.get("facility-indicator")?.render(renderer);

  renderer.drawRectangle(882, 580, 112, 10, colors.hazard);
  renderer.drawRectangle(894, 577, 10, 16, colors.facilityText);
  renderer.drawRectangle(920, 577, 10, 16, colors.facilityText);
  renderer.drawRectangle(946, 577, 10, 16, colors.facilityText);
  renderer.drawText("CAUTION / STATIC HAZARD MARKING", 938, 570, colors.hazard, "8px monospace", "center");

  renderer.drawLine(260, 137, 260, 192, colors.facilitySteel, 4);
  renderer.drawLine(1000, 137, 1000, 200, colors.facilitySteel, 4);
  renderer.drawLine(260, 192, 310, 192, colors.facilitySteel, 3);
  renderer.drawLine(950, 200, 1000, 200, colors.facilitySteel, 3);
  renderer.drawCircle(310, 192, 7, colors.orange);
  renderer.drawCircle(950, 200, 7, colors.purple);

  renderer.drawText("OBJECT TIMELINES", 86, 398, colors.facilityText, "10px monospace");
  renderer.drawText("CYAN / SYNC", 86, 416, colors.accent, "8px monospace");
  renderer.drawText("ORANGE / DELAY", 86, 432, colors.orange, "8px monospace");
  renderer.drawText("PURPLE / ADVANCE", 86, 448, colors.purple, "8px monospace");
}

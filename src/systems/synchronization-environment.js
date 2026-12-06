import { GAME_CONFIG } from "../config.js";
import { drawClockMachine } from "./temporal-facility.js";

const colors = GAME_CONFIG.colors;

export function drawSynchronizationEnvironment(renderer, timeSeconds, level) {
  if (
    !renderer ||
    typeof renderer.drawRectangle !== "function" ||
    typeof renderer.drawLine !== "function" ||
    typeof renderer.drawText !== "function" ||
    !Number.isFinite(timeSeconds) ||
    !Array.isArray(level?.platforms) ||
    level.platforms.length !== 2 ||
    !level.door ||
    !level.manualSwitch ||
    !Array.isArray(level.hazards) ||
    !Array.isArray(level.floorSections)
  ) {
    throw new TypeError("Synchronization rendering requires its level objects and a Canvas renderer.");
  }

  renderer.drawRectangle(38, 38, 1204, 644, "rgba(10, 19, 30, 0.62)", colors.facilityFrame, 3);
  renderer.drawRectangle(48, 48, 1184, 88, colors.facilityHeader, colors.facilitySteel, 2);
  renderer.drawRectangle(48, 136, 1184, 454, "rgba(12, 24, 37, 0.74)", colors.facilitySteel, 2);
  renderer.drawText("SECTOR 02 / SYNCHRONIZATION CHAMBER", 74, 82, colors.facilityText, "12px monospace");
  renderer.drawText("TWO LOCAL STREAMS / ONE EXIT WINDOW", 74, 103, colors.facilityMuted, "9px monospace");

  for (const floor of level.floorSections) {
    renderer.drawRectangle(floor.x, floor.y, floor.width, floor.height, colors.facilityFloor, colors.facilitySteel, 2);
    renderer.drawRectangle(floor.x, floor.y, floor.width, 7, colors.accent);
  }

  renderer.drawRectangle(300, 510, 380, 80, "#0b111a", null);
  renderer.drawRectangle(820, 510, 280, 80, "#0b111a", null);
  renderer.drawText("CROSSING A", 490, 570, colors.facilityMuted, "9px monospace", "center");
  renderer.drawText("CROSSING B", 960, 570, colors.facilityMuted, "9px monospace", "center");

  for (let index = 0; index < 7; index += 1) {
    const x = 86 + index * 164;
    renderer.drawRectangle(x, 62, 102, 48, "#1a2a3a", "#354e61", 1);
    renderer.drawLine(x + 10, 100, x + 92, 100, colors.facilitySteel);
  }
  drawClockMachine(renderer, 640, 265, timeSeconds);

  level.platforms[0].render(renderer, "PLATFORM A");
  level.platforms[1].render(renderer, "PLATFORM B");
  level.hazards[0].render(renderer);
  level.manualSwitch.render(renderer, { nearby: level.isSwitchNearby });
  level.door.render(renderer);
  renderer.drawLine(1218, 504, 1218, 570, colors.green, 3);
  renderer.drawText("FINISH", 1216, 494, colors.green, "8px monospace", "right");
}

import { GAME_CONFIG } from "../config.js";
import { drawClockMachine } from "./temporal-facility.js";

const colors = GAME_CONFIG.colors;

export function drawTimeBasicsEnvironment(renderer, timeSeconds, level) {
  if (
    !renderer ||
    typeof renderer.drawRectangle !== "function" ||
    typeof renderer.drawLine !== "function" ||
    typeof renderer.drawText !== "function" ||
    !Number.isFinite(timeSeconds) ||
    !level?.platform ||
    !level?.door ||
    !level?.manualSwitch ||
    !Array.isArray(level.floorSections)
  ) {
    throw new TypeError("Time Basics rendering requires its level objects and a Canvas renderer.");
  }

  renderer.drawRectangle(38, 38, 1204, 644, "rgba(10, 19, 30, 0.62)", colors.facilityFrame, 3);
  renderer.drawRectangle(48, 48, 1184, 88, colors.facilityHeader, colors.facilitySteel, 2);
  renderer.drawRectangle(48, 136, 1184, 454, "rgba(12, 24, 37, 0.74)", colors.facilitySteel, 2);
  renderer.drawText("TIME BASICS / TRAINING LANE", 74, 82, colors.facilityText, "12px monospace");
  renderer.drawText("ONE PLATFORM / ONE SWITCH / ONE TIMED EXIT", 74, 103, colors.facilityMuted, "9px monospace");

  renderer.drawRectangle(420, 510, 440, 80, "#0b111a", null);
  renderer.drawLine(420, 510, 420, 590, colors.hazard, 2);
  renderer.drawLine(860, 510, 860, 590, colors.hazard, 2);
  renderer.drawText("TIMING GAP", 640, 566, colors.facilityMuted, "9px monospace", "center");

  for (const floor of level.floorSections) {
    renderer.drawRectangle(floor.x, floor.y, floor.width, floor.height, colors.facilityFloor, colors.facilitySteel, 2);
    renderer.drawRectangle(floor.x, floor.y, floor.width, 7, colors.accent);
  }

  for (let index = 0; index < 8; index += 1) {
    const x = 86 + index * 148;
    renderer.drawRectangle(x, 62, 92, 48, "#1a2a3a", "#354e61", 1);
    renderer.drawLine(x + 10, 100, x + 82, 100, colors.facilitySteel);
  }

  drawClockMachine(renderer, 640, 270, timeSeconds);
  renderer.drawCircle(192, 284, 54, "rgba(20, 35, 50, 0.7)", colors.facilitySteel, 2);
  renderer.drawCircle(192, 284, 36, null, colors.orange, 4);
  renderer.drawText("MASTER CLOCK", 192, 354, colors.facilityMuted, "9px monospace", "center");

  renderer.drawRectangle(
    level.platform.x - 4,
    level.platform.y + level.platform.height,
    level.platform.width + 8,
    8,
    colors.facilitySupport,
  );
  level.platform.render(renderer, "DELAYED PLATFORM");
  level.manualSwitch.render(renderer, { nearby: level.isSwitchNearby });
  level.door.render(renderer);
  renderer.drawLine(1208, 504, 1208, 570, colors.green, 3);
  renderer.drawText("FINISH", 1206, 494, colors.green, "8px monospace", "right");

  renderer.drawRectangle(190, 506, 42, 40, colors.facilityMachine, colors.accent, 2);
  renderer.drawCircle(211, 526, 10, colors.accent);
  renderer.drawText("TIME CONTROL", 211, 493, colors.accent, "8px monospace", "center");
  renderer.drawText("JUMP ON / RIDE / JUMP OFF", 640, 462, colors.facilityText, "9px monospace", "center");
}

import { GAME_CONFIG } from "../config.js";
import { drawClockMachine } from "./temporal-facility.js";

export function drawAdvancedLevelEnvironment(renderer, timeSeconds, level) {
  const visuals = level?.visuals;
  if (
    !renderer ||
    typeof renderer.drawRectangle !== "function" ||
    typeof renderer.drawCircle !== "function" ||
    typeof renderer.drawLine !== "function" ||
    typeof renderer.drawText !== "function" ||
    !Number.isFinite(timeSeconds) ||
    !visuals ||
    typeof visuals.title !== "string" ||
    typeof visuals.accent !== "string" ||
    !Array.isArray(level.platforms) ||
    !Array.isArray(level.doors) ||
    !Array.isArray(level.hazards) ||
    !Array.isArray(level.obstacles) ||
    !Array.isArray(level.floorSections) ||
    !Array.isArray(level.manualSwitches)
  ) {
    throw new TypeError("Advanced level rendering requires its configured objects and visuals.");
  }

  const colors = GAME_CONFIG.colors;
  renderer.drawRectangle(38, 38, 1204, 644, "rgba(10, 19, 30, 0.72)", visuals.accent, 3);
  renderer.drawRectangle(48, 48, 1184, 88, "#142432", visuals.secondary ?? colors.facilitySteel, 2);
  renderer.drawRectangle(48, 136, 1184, 454, "rgba(12, 24, 37, 0.82)", colors.facilitySteel, 2);
  renderer.drawText(visuals.title, 74, 82, colors.facilityText, "12px monospace");
  renderer.drawText(visuals.subtitle, 74, 103, visuals.accent, "9px monospace");

  for (const floor of level.floorSections) {
    renderer.drawRectangle(
      floor.x,
      floor.y,
      floor.width,
      floor.height,
      floor.kind === "floor" ? colors.facilityFloor : "#182b3d",
      visuals.secondary ?? colors.facilitySteel,
      2,
    );
    renderer.drawRectangle(floor.x, floor.y, floor.width, 7, visuals.accent);
  }

  for (const marker of visuals.markers ?? []) {
    renderer.drawCircle(marker.x, marker.y, marker.radius, "rgba(11, 21, 33, 0.78)", visuals.accent, 2);
    renderer.drawCircle(marker.x, marker.y, marker.radius * 0.68, null, visuals.secondary ?? visuals.accent, 1);
    renderer.drawText(
      marker.label,
      marker.x,
      marker.y + 4,
      visuals.secondary ?? visuals.accent,
      "10px monospace",
      "center",
    );
  }

  drawClockMachine(renderer, 640, 268, timeSeconds);
  renderer.drawText(
    visuals.motif,
    640,
    366,
    visuals.secondary ?? colors.facilityText,
    "9px monospace",
    "center",
  );

  level.platforms.forEach((platform, index) => {
    platform.render(renderer, `BRIDGE ${String.fromCharCode(65 + index)}`);
  });
  for (const obstacle of level.obstacles) {
    obstacle.render(renderer);
  }
  for (const hazard of level.hazards) {
    hazard.render(renderer);
  }
  level.manualSwitches.forEach((manualSwitch, index) => {
    manualSwitch.render(renderer, {
      nearby: level.switchProximityStates[index] === true,
    });
  });
  for (const door of level.doors) {
    door.render(renderer);
  }

  renderer.drawLine(1218, 504, 1218, 570, colors.green, 3);
  renderer.drawText("FINAL EXIT", 1216, 494, colors.green, "8px monospace", "right");
}

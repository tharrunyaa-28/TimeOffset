import { GAME_CONFIG } from "../config.js";

export const TIME_OFFSET_DEMO_STREAMS = Object.freeze([
  Object.freeze({ id: "demo-advanced", offset: -2 }),
  Object.freeze({ id: "demo-synchronized", offset: 0 }),
  Object.freeze({ id: "demo-delayed", offset: 2 }),
]);

const colorsByState = Object.freeze({
  advanced: GAME_CONFIG.colors.purple,
  delayed: GAME_CONFIG.colors.orange,
  normal: GAME_CONFIG.colors.accent,
  paused: GAME_CONFIG.colors.facilityMuted,
  synchronized: GAME_CONFIG.colors.green,
});

const PANEL = Object.freeze({ x: 960, y: 220, width: 285, height: 64 });
const TRACK = Object.freeze({ x: 1090, width: 143 });

export function registerTimeOffsetDemo(system) {
  for (const stream of TIME_OFFSET_DEMO_STREAMS) {
    system.registerObject(stream.id, { timeOffset: stream.offset });
  }
}

export function drawTimeOffsetDemo(renderer, system, displayTime = system.globalTime) {
  renderer.drawRectangle(
    PANEL.x,
    PANEL.y,
    PANEL.width,
    PANEL.height,
    "rgba(9, 17, 26, 0.9)",
    GAME_CONFIG.colors.facilitySteel,
    1,
  );
  renderer.drawText(
    "LOCAL TIME / OFFSET TEST",
    PANEL.x + 12,
    PANEL.y + 13,
    GAME_CONFIG.colors.facilityText,
    "9px monospace",
  );

  for (let index = 0; index < TIME_OFFSET_DEMO_STREAMS.length; index += 1) {
    const stream = TIME_OFFSET_DEMO_STREAMS[index];
    const object = system.getObject(stream.id);
    const rowY = PANEL.y + 26 + index * 16;
    const color = colorsByState[object.state];
    const offsetLabel = `${object.timeOffset >= 0 ? "+" : ""}${object.timeOffset.toFixed(1)}s`;
    const stateLabel = object.state.toUpperCase();
    const phase = ((displayTime + object.timeOffset) * Math.PI * 2) / 5;
    const markerProgress = (1 + Math.sin(phase)) / 2;

    renderer.drawText(
      `${stateLabel} ${offsetLabel}`,
      PANEL.x + 12,
      rowY + 3,
      color,
      "8px monospace",
    );
    renderer.drawLine(
      TRACK.x,
      rowY,
      TRACK.x + TRACK.width,
      rowY,
      "rgba(183, 199, 215, 0.28)",
      2,
    );
    renderer.drawCircle(TRACK.x + markerProgress * TRACK.width, rowY, 4, color);
  }
}

import { GAME_CONFIG } from "../config.js";

export function drawPuzzleStatus(
  renderer,
  status,
  synchronizationToleranceSeconds,
  isSynchronizationValid,
  title = "TEST BAY",
  exitLabel = "EXIT",
) {
  if (
    !renderer ||
    typeof renderer.drawRectangle !== "function" ||
    typeof renderer.drawText !== "function" ||
    !status ||
    !Array.isArray(status.objectives) ||
    !Number.isInteger(status.completedCount) ||
    !Number.isInteger(status.totalCount) ||
    !Number.isFinite(synchronizationToleranceSeconds) ||
    synchronizationToleranceSeconds < 0 ||
    typeof isSynchronizationValid !== "boolean" ||
    typeof title !== "string" ||
    title.trim().length === 0 ||
    typeof exitLabel !== "string" ||
    exitLabel.trim().length === 0
  ) {
    throw new TypeError("Puzzle status rendering requires valid puzzle progress and renderer data.");
  }

  const x = 920;
  const y = 138;
  const width = 342;
  const lineHeight = 16;
  const height = 62 + status.objectives.length * lineHeight;
  const accent = status.isComplete ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.accent;
  renderer.drawRectangle(
    x,
    y,
    width,
    height,
    "rgba(10, 19, 29, 0.94)",
    status.isComplete ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.facilitySteel,
    1,
  );
  renderer.drawText(
    `${title} / SYNC +/-${synchronizationToleranceSeconds.toFixed(2)} s`,
    x + 12,
    y + 16,
    accent,
    "9px monospace",
  );

  status.objectives.forEach((objective, index) => {
    const marker = objective.isComplete ? "[OK]" : "[  ]";
    renderer.drawText(
      `${marker} ${objective.name}`,
      x + 12,
      y + 33 + index * lineHeight,
      objective.isComplete ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.facilityText,
      "8px monospace",
    );
  });

  const progressY = y + 34 + status.objectives.length * lineHeight;
  renderer.drawText(
    `SYNC WINDOW / ${isSynchronizationValid ? "ALIGNED" : "WAITING"}`,
    x + 12,
    progressY,
    isSynchronizationValid ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.orange,
    "8px monospace",
  );
  renderer.drawText(
    `${exitLabel} / ${status.isComplete ? "UNLOCKED" : "LOCKED"}   ${status.completedCount}/${status.totalCount}`,
    x + 12,
    progressY + lineHeight,
    status.isComplete ? GAME_CONFIG.colors.green : GAME_CONFIG.colors.hazard,
    "8px monospace",
  );
}

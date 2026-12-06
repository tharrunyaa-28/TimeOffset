export const FACILITY_LAYOUT = Object.freeze({
  floor: Object.freeze({ x: 48, y: 590, width: 1184, height: 78 }),
  platformSurfaceHeight: 27,
  platformSupport: Object.freeze({
    leftInset: 18,
    rightInset: 33,
    topOffset: 26,
    width: 15,
    height: 70,
  }),
  platforms: Object.freeze([
    Object.freeze({
      id: "synchronized-platform",
      x: 126,
      y: 462,
      width: 242,
      color: "accent",
      label: "SYNCHRONIZED PLATFORM",
    }),
    Object.freeze({
      id: "delayed-platform",
      x: 490,
      y: 434,
      width: 260,
      color: "orange",
      label: "DELAYED PLATFORM",
    }),
    Object.freeze({
      id: "advanced-platform",
      x: 872,
      y: 462,
      width: 226,
      color: "purple",
      label: "ADVANCED PLATFORM",
    }),
  ]),
  exitDoor: Object.freeze({ x: 1104, y: 338, width: 102, height: 250 }),
});

export function createFacilityColliders() {
  const support = FACILITY_LAYOUT.platformSupport;
  const floor = FACILITY_LAYOUT.floor;
  const door = FACILITY_LAYOUT.exitDoor;
  const colliders = [
    { id: "facility-floor", kind: "floor", ...floor },
    { id: "exit-door", kind: "barrier", ...door },
  ];

  for (const platform of FACILITY_LAYOUT.platforms) {
    colliders.push({
      id: platform.id,
      kind: "platform",
      x: platform.x,
      y: platform.y,
      width: platform.width,
      height: FACILITY_LAYOUT.platformSurfaceHeight,
    });
    colliders.push(
      {
        id: `${platform.id}-left-support`,
        kind: "barrier",
        x: platform.x + support.leftInset,
        y: platform.y + support.topOffset,
        width: support.width,
        height: support.height,
      },
      {
        id: `${platform.id}-right-support`,
        kind: "barrier",
        x: platform.x + platform.width - support.rightInset,
        y: platform.y + support.topOffset,
        width: support.width,
        height: support.height,
      },
    );
  }

  return colliders;
}

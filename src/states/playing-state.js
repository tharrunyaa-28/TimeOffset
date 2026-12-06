import { GAME_CONFIG } from "../config.js";
import {
  createFacilityColliders,
  FACILITY_LAYOUT,
} from "../systems/facility-collisions.js";
import { PhysicsSystem } from "../systems/physics-system.js";
import { TimeControlledLight } from "../entities/time-controlled-light.js";
import { TimeDoor } from "../entities/time-door.js";
import { TimeMovingObstacle } from "../entities/time-moving-obstacle.js";
import { TimePlatform } from "../entities/time-platform.js";
import { TimeSwitch } from "../entities/time-switch.js";

const noPlayerInput = Object.freeze({
  isKeyDown: () => false,
  wasKeyPressed: () => false,
});

function wasAnyKeyPressed(input, keys) {
  return keys.some((key) => input.wasKeyPressed(key));
}

function getObjectBounds(object) {
  if (Number.isFinite(object.width) && Number.isFinite(object.height)) {
    return { x: object.x, y: object.y, width: object.width, height: object.height };
  }
  if (Number.isFinite(object.radius)) {
    return {
      x: object.x - object.radius,
      y: object.y - object.radius,
      width: object.radius * 2,
      height: object.radius * 2,
    };
  }
  throw new TypeError(`Time-controlled object "${object.id}" has no selectable bounds.`);
}

function getDistanceToObject(object, x, y) {
  const bounds = getObjectBounds(object);
  const closestX = Math.max(bounds.x, Math.min(x, bounds.x + bounds.width));
  const closestY = Math.max(bounds.y, Math.min(y, bounds.y + bounds.height));
  return Math.hypot(x - closestX, y - closestY);
}

export class PlayingState {
  constructor({ titleScreen, playingScreen, player, timeOffsetSystem, timeControlPanel }) {
    if (
      !timeControlPanel ||
      typeof timeControlPanel.update !== "function" ||
      typeof timeControlPanel.announce !== "function" ||
      typeof timeControlPanel.hide !== "function"
    ) {
      throw new TypeError("Playing state requires a time-control panel.");
    }

    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.player = player;
    this.timeControlPanel = timeControlPanel;
    this.physicsSystem = new PhysicsSystem();
    this.timeObjectsById = new Map();
    this.timeObjects = this.createTimeObjects(timeOffsetSystem);
    this.selectedTimeObject = null;
    this.isAdjustingTimeOffset = false;

    const replacedColliderIds = new Set(["exit-door"]);
    for (const platform of FACILITY_LAYOUT.platforms) {
      replacedColliderIds.add(platform.id);
      replacedColliderIds.add(`${platform.id}-left-support`);
      replacedColliderIds.add(`${platform.id}-right-support`);
    }
    this.staticColliders = createFacilityColliders().filter(
      (collider) => !replacedColliderIds.has(collider.id),
    );
    this.colliders = [];
    this.refreshColliders();
  }

  createTimeObjects(timeOffsetSystem) {
    const settings = GAME_CONFIG.timeObjects;
    const support = FACILITY_LAYOUT.platformSupport;
    const platforms = FACILITY_LAYOUT.platforms.map((platform, index) => {
      const object = new TimePlatform({
        ...platform,
        displayName: platform.label,
        timeOffsetSystem,
        timeOffset: settings.platformOffsets[index],
        height: FACILITY_LAYOUT.platformSurfaceHeight,
        axis: "y",
        movementDistance: settings.platformMovementDistance,
        movementDuration: settings.platformMovementDuration,
        waitingDuration: settings.platformWaitingDuration,
        supports: [
          {
            id: `${platform.id}-left-support`,
            offsetX: support.leftInset,
            offsetY: support.topOffset,
            width: support.width,
            height: support.height,
          },
          {
            id: `${platform.id}-right-support`,
            offsetX: platform.width - support.rightInset,
            offsetY: support.topOffset,
            width: support.width,
            height: support.height,
          },
        ],
      });
      this.timeObjectsById.set(object.id, object);
      return object;
    });

    const doorLayout = FACILITY_LAYOUT.exitDoor;
    const door = new TimeDoor({
      id: doorLayout.id ?? "exit-door",
      displayName: "Exit door",
      timeOffsetSystem,
      ...doorLayout,
      timeOffset: settings.doorTimeOffset,
      activationDelay: settings.doorActivationDelay,
      activationDuration: settings.doorActivationDuration,
      deactivationDelay: settings.doorDeactivationDelay,
    });
    const obstacle = new TimeMovingObstacle({
      id: "moving-obstacle",
      displayName: "Moving obstacle",
      timeOffsetSystem,
      timeOffset: settings.obstacleTimeOffset,
      x: 790,
      y: 380,
      width: 44,
      height: 18,
      axis: "x",
      movementDistance: settings.obstacleMovementDistance,
      movementDuration: settings.obstacleMovementDuration,
      waitingDuration: settings.obstacleWaitingDuration,
    });
    const timeSwitch = new TimeSwitch({
      id: "timed-switch",
      displayName: "Timed switch",
      timeOffsetSystem,
      timeOffset: 0,
      x: 630,
      y: 520,
      activationDelay: settings.switchActivationDelay,
      activationDuration: settings.switchActivationDuration,
      deactivationDelay: settings.switchDeactivationDelay,
    });
    const indicator = new TimeControlledLight({
      id: "facility-indicator",
      displayName: "Facility indicator",
      timeOffsetSystem,
      timeOffset: settings.lightTimeOffset,
      x: 910,
      y: 286,
      radius: 11,
      activationDelay: settings.lightActivationDelay,
      activationDuration: settings.lightActivationDuration,
      deactivationDelay: settings.lightDeactivationDelay,
    });

    for (const object of [door, obstacle, timeSwitch, indicator]) {
      this.timeObjectsById.set(object.id, object);
    }
    return [...platforms, door, obstacle, timeSwitch, indicator];
  }

  updateTimeObjects() {
    for (const object of this.timeObjects) {
      object.update();
    }
    this.refreshColliders();
    if (this.selectedTimeObject) {
      this.timeControlPanel.update(this.selectedTimeObject, this.isAdjustingTimeOffset);
    }
  }

  refreshColliders() {
    this.colliders.length = 0;
    this.colliders.push(...this.staticColliders);
    for (const object of this.timeObjects) {
      object.addCollidersTo(this.colliders);
    }
  }

  enter() {
    this.titleScreen.hidden = true;
    this.playingScreen.hidden = false;
    this.playingScreen.classList.remove("time-control-active");
    this.timeControlPanel.hide();
    this.playingScreen.focus({ preventScroll: true });
  }

  exit() {
    this.selectedTimeObject = null;
    this.isAdjustingTimeOffset = false;
    this.playingScreen.classList.remove("time-control-active");
    this.timeControlPanel.hide();
  }

  update(deltaTime, context) {
    const input = context.input;
    let suppressPlayerInput = this.isAdjustingTimeOffset;

    if (input.wasPointerPressed()) {
      const pointer = input.getPointerPosition();
      const object = pointer.inside ? this.getTimeObjectAt(pointer.x, pointer.y) : null;
      if (object) {
        this.selectTimeObject(object);
        suppressPlayerInput = true;
      }
    }

    if (input.wasKeyPressed(GAME_CONFIG.controls.interact)) {
      const nearbyObject = this.getNearestTimeObject();
      const device = GAME_CONFIG.interaction.timeControl;
      const playerCenterX = this.player.x + this.player.width / 2;
      const playerCenterY = this.player.y + this.player.height / 2;
      const deviceDistance = Math.hypot(
        playerCenterX - device.x,
        playerCenterY - device.y,
      );
      if (
        nearbyObject &&
        (deviceDistance > device.range ||
          getDistanceToObject(nearbyObject, playerCenterX, playerCenterY) < deviceDistance)
      ) {
        this.selectTimeObject(nearbyObject);
        suppressPlayerInput = true;
      } else if (!this.isAdjustingTimeOffset) {
        const linked = this.player.interactWith(device);
        if (linked) {
          this.timeControlPanel.announce(
            "Time-control device linked. Click a timed object or move near one to adjust its timeline.",
          );
        }
      }
    }

    if (this.isAdjustingTimeOffset) {
      if (input.wasKeyPressed(GAME_CONFIG.controls.resetTimeOffset)) {
        this.resetSelectedTimeOffset();
        suppressPlayerInput = true;
      } else if (input.wasKeyPressed(GAME_CONFIG.controls.confirmTimeOffset)) {
        this.confirmSelectedTimeOffset();
        suppressPlayerInput = true;
      } else if (wasAnyKeyPressed(input, GAME_CONFIG.controls.moveLeft)) {
        this.adjustSelectedTimeOffset(-1);
        suppressPlayerInput = true;
      } else if (wasAnyKeyPressed(input, GAME_CONFIG.controls.moveRight)) {
        this.adjustSelectedTimeOffset(1);
        suppressPlayerInput = true;
      }
    }

    this.player.update(
      deltaTime,
      suppressPlayerInput ? noPlayerInput : input,
      this.physicsSystem,
      this.colliders,
    );
  }

  getNearestTimeObject() {
    const settings = GAME_CONFIG.timeOffsetControl;
    const playerCenterX = this.player.x + this.player.width / 2;
    const playerCenterY = this.player.y + this.player.height / 2;
    let nearestObject = null;
    let nearestDistance = settings.interactionRange;

    for (const object of this.timeObjects) {
      const distance = getDistanceToObject(object, playerCenterX, playerCenterY);
      if (distance <= nearestDistance) {
        nearestObject = object;
        nearestDistance = distance;
      }
    }
    return nearestObject;
  }

  getTimeObjectAt(x, y) {
    const padding = 10;
    for (let index = this.timeObjects.length - 1; index >= 0; index -= 1) {
      const object = this.timeObjects[index];
      const bounds = getObjectBounds(object);
      if (
        x >= bounds.x - padding &&
        x <= bounds.x + bounds.width + padding &&
        y >= bounds.y - padding &&
        y <= bounds.y + bounds.height + padding
      ) {
        return object;
      }
    }
    return null;
  }

  selectTimeObject(object) {
    if (!object || this.timeObjectsById.get(object.id) !== object) {
      throw new TypeError("Only a registered time-controlled object can be selected.");
    }
    this.selectedTimeObject = object;
    this.isAdjustingTimeOffset = true;
    this.player.velocityX = 0;
    this.playingScreen.focus({ preventScroll: true });
    this.playingScreen.classList.add("time-control-active");
    this.timeControlPanel.update(object, true);
    this.timeControlPanel.announce(
      `${object.displayName} selected. Use A or left arrow to advance, D or right arrow to delay, Space to confirm, or R to reset.`,
    );
  }

  adjustSelectedTimeOffset(direction) {
    if (!this.selectedTimeObject || ![-1, 1].includes(direction)) {
      throw new TypeError("Time-offset adjustments require a selected object and direction.");
    }

    const settings = GAME_CONFIG.timeOffsetControl;
    const currentTarget = this.selectedTimeObject.timeline.targetOffset;
    const targetOffset = Number(
      Math.max(
        settings.minimumOffset,
        Math.min(settings.maximumOffset, currentTarget + direction * settings.adjustmentStep),
      ).toFixed(8),
    );
    if (targetOffset === currentTarget) {
      this.timeControlPanel.announce(
        `Offset limit ${targetOffset > 0 ? "+" : ""}${targetOffset.toFixed(2)} seconds reached.`,
      );
      return false;
    }

    this.selectedTimeObject.timeOffsetSystem.setOffset(this.selectedTimeObject.id, targetOffset);
    this.selectedTimeObject.update();
    this.refreshColliders();
    this.timeControlPanel.update(this.selectedTimeObject, true);
    this.timeControlPanel.announce(
      `${this.selectedTimeObject.displayName} target offset ${targetOffset > 0 ? "+" : ""}${targetOffset.toFixed(2)} seconds.`,
    );
    return true;
  }

  resetSelectedTimeOffset() {
    if (!this.selectedTimeObject) {
      throw new Error("Cannot reset a time offset without a selected object.");
    }
    this.selectedTimeObject.reset();
    this.refreshColliders();
    this.timeControlPanel.update(this.selectedTimeObject, true);
    const targetOffset = this.selectedTimeObject.timeline.targetOffset;
    this.timeControlPanel.announce(
      `${this.selectedTimeObject.displayName} reset to its initial offset ${targetOffset > 0 ? "+" : ""}${targetOffset.toFixed(2)} seconds.`,
    );
  }

  confirmSelectedTimeOffset() {
    if (!this.selectedTimeObject) {
      throw new Error("Cannot confirm a time offset without a selected object.");
    }
    this.isAdjustingTimeOffset = false;
    this.timeControlPanel.update(this.selectedTimeObject, false);
    const targetOffset = this.selectedTimeObject.timeline.targetOffset;
    this.timeControlPanel.announce(
      `${this.selectedTimeObject.displayName} offset confirmed at ${targetOffset > 0 ? "+" : ""}${targetOffset.toFixed(2)} seconds.`,
    );
  }

  render(renderer) {
    this.player.render(renderer);
  }
}

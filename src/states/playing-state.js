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

export class PlayingState {
  constructor({ titleScreen, playingScreen, player, timeOffsetSystem }) {
    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.player = player;
    this.physicsSystem = new PhysicsSystem();
    this.timeObjectsById = new Map();
    this.timeObjects = this.createTimeObjects(timeOffsetSystem);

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
      timeOffsetSystem,
      ...doorLayout,
      timeOffset: settings.doorTimeOffset,
      activationDelay: settings.doorActivationDelay,
      activationDuration: settings.doorActivationDuration,
      deactivationDelay: settings.doorDeactivationDelay,
    });
    const obstacle = new TimeMovingObstacle({
      id: "moving-obstacle",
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
    this.playingScreen.focus({ preventScroll: true });
  }

  update(deltaTime, context) {
    this.player.update(deltaTime, context.input, this.physicsSystem, this.colliders);
    if (context.input.wasKeyPressed(GAME_CONFIG.controls.interact)) {
      this.player.interactWith(GAME_CONFIG.interaction.timeControl);
    }
  }

  render(renderer) {
    this.player.render(renderer);
  }
}

import { GAME_CONFIG } from "../config.js";
import {
  createFacilityColliders,
  FACILITY_LAYOUT,
} from "../systems/facility-collisions.js";
import { PhysicsSystem } from "../systems/physics-system.js";
import { TimeControlledLight } from "../entities/time-controlled-light.js";
import { TimeDoor } from "../entities/time-door.js";
import { TimeHazard } from "../entities/time-hazard.js";
import { TimeMovingObstacle } from "../entities/time-moving-obstacle.js";
import { TimePlatform } from "../entities/time-platform.js";
import { TimeSwitch } from "../entities/time-switch.js";
import { rectanglesOverlap } from "../systems/collision.js";
import { ManualSwitch, PressureSwitch } from "../entities/interactive-switch.js";
import {
  ObjectiveTrigger,
  ProximityTrigger,
  TimedActivationTrigger,
  TriggerSystem,
} from "../systems/trigger-system.js";
import { SwitchSequence } from "../systems/switch-sequence.js";
import {
  areObjectsSynchronized,
  isWithinTolerance,
  PuzzleSystem,
} from "../systems/puzzle-system.js";
import { drawPuzzleStatus } from "../ui/puzzle-status.js";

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
  constructor({
    titleScreen,
    playingScreen,
    playingSectorLabel = null,
    playingHeading = null,
    player,
    timeOffsetSystem,
    timeControlPanel,
    hud = null,
    levelConfig = null,
    tutorialPanel = null,
    tutorialStepLabel = null,
    tutorialMessage = null,
    levelCompleteScreen = null,
    levelCompleteRestartButton = null,
    levelCompleteCopy = null,
    triggerConfig = null,
    puzzleConfig = null,
    onLevelComplete = null,
    audioManager = null,
    effectsManager = null,
  }) {
    if (
      !timeControlPanel ||
      typeof timeControlPanel.update !== "function" ||
      typeof timeControlPanel.announce !== "function" ||
      typeof timeControlPanel.hide !== "function"
    ) {
      throw new TypeError("Playing state requires a time-control panel.");
    }
    if (
      hud !== null &&
      (!hud ||
        typeof hud.update !== "function" ||
        typeof hud.announce !== "function" ||
        typeof hud.show !== "function" ||
        typeof hud.hide !== "function")
    ) {
      throw new TypeError("Playing state requires a valid game HUD when one is provided.");
    }
    if (
      levelConfig &&
      (!tutorialPanel ||
        !tutorialStepLabel ||
        !tutorialMessage ||
        !levelCompleteScreen ||
        !levelCompleteRestartButton ||
        typeof tutorialMessage !== "object" ||
        !("textContent" in tutorialMessage) ||
        !("hidden" in tutorialPanel) ||
        !("hidden" in levelCompleteScreen) ||
        typeof levelCompleteRestartButton.focus !== "function")
    ) {
      throw new TypeError("Guided levels require tutorial and completion screen elements.");
    }

    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.playingSectorLabel = playingSectorLabel;
    this.playingHeading = playingHeading;
    this.player = player;
    this.timeOffsetSystem = timeOffsetSystem;
    this.timeControlPanel = timeControlPanel;
    this.hud = hud;
    this.levelConfig = levelConfig;
    this.isGuidedTutorial = Array.isArray(levelConfig?.tutorialSteps);
    this.tutorialPanel = tutorialPanel;
    this.tutorialStepLabel = tutorialStepLabel;
    this.tutorialMessage = tutorialMessage;
    this.levelCompleteScreen = levelCompleteScreen;
    this.levelCompleteRestartButton = levelCompleteRestartButton;
    this.levelCompleteCopy = levelCompleteCopy;
    this.onLevelComplete =
      typeof onLevelComplete === "function" ? onLevelComplete : null;
    this.audioManager = audioManager;
    this.effectsManager = effectsManager;
    this.puzzleConfig = puzzleConfig ?? levelConfig?.puzzle ?? GAME_CONFIG.puzzles.testBay;
    triggerConfig ??= levelConfig
      ? levelConfig.manualSwitches
        ? {
            manualSwitches: levelConfig.manualSwitches,
            objective: {
              id: `${levelConfig.id}-switch-sequence-objective`,
              conditions: ["switch-sequence"],
            },
          }
        : {
            manualSwitch: levelConfig.manualSwitch,
            objective: {
              id: `${levelConfig.id}-switch-objective`,
              conditions: ["manual"],
            },
          }
      : GAME_CONFIG.triggerConfigs.testBay;
    this.switchSequence = levelConfig?.switchSequence
      ? new SwitchSequence(levelConfig.switchSequence)
      : null;
    this.physicsSystem = new PhysicsSystem();
    this.timeObjectsById = new Map();
    this.timeObjects = this.createTimeObjects(timeOffsetSystem);
    this.puzzleSystem = this.createPuzzleSystem(this.puzzleConfig);
    this.hazards = this.timeObjects.filter((object) => object instanceof TimeHazard);
    this.hazardRecoveryTime = 0;
    this.hazardFailureFeedbackTime = 0;
    this.elapsedTime = 0;
    this.score = 0;
    this.isPaused = false;
    this.isLevelComplete = false;
    this.tutorialStep = 0;
    this.tutorialAdjustmentDirections = new Set();
    this.tutorialJumpObserved = false;
    this.tutorialSwitchWasTurnedOff = false;
    this.tutorialPlatformObservationY = null;
    this.isTutorialSwitchNearby = false;
    this.switchProximityStates = new Map();
    this.selectedTimeObject = null;
    this.isAdjustingTimeOffset = false;
    this.triggerSystem = new TriggerSystem();
    const manualSwitchConfigs =
      triggerConfig.manualSwitches ?? [triggerConfig.manualSwitch];
    if (
      !Array.isArray(manualSwitchConfigs) ||
      manualSwitchConfigs.length === 0 ||
      manualSwitchConfigs.some((switchConfig) => !switchConfig)
    ) {
      throw new TypeError("Playing states require at least one configured manual switch.");
    }
    this.manualSwitchConfigs = manualSwitchConfigs;
    this.manualSwitches = manualSwitchConfigs.map(
      (switchConfig) => new ManualSwitch(switchConfig),
    );
    this.manualSwitch = this.manualSwitches[0];
    this.manualSwitchesById = new Map(
      this.manualSwitches.map((manualSwitch) => [manualSwitch.id, manualSwitch]),
    );
    if (
      this.manualSwitchesById.size !== this.manualSwitches.length ||
      this.switchSequence?.switchIds.some(
        (switchId) => !this.manualSwitchesById.has(switchId),
      )
    ) {
      throw new TypeError("Level switch configurations must have unique IDs and complete sequences.");
    }
    this.manualSwitchProximities = this.manualSwitches.map((manualSwitch) => {
      const switchConfig = manualSwitchConfigs.find(({ id }) => id === manualSwitch.id);
      const proximity = new ProximityTrigger({
        id: `${manualSwitch.id}-proximity`,
        x: manualSwitch.x + manualSwitch.width / 2,
        y: manualSwitch.y + manualSwitch.height / 2,
        range:
          triggerConfig.proximityRange ??
          switchConfig.proximityRange ??
          manualSwitch.interactionRange,
      });
      this.switchProximityStates.set(manualSwitch.id, false);
      return proximity;
    });
    this.manualSwitchProximity = this.manualSwitchProximities[0];
    this.pressureSwitch = triggerConfig.pressureSwitch
      ? new PressureSwitch(triggerConfig.pressureSwitch)
      : null;
    this.objectiveTrigger = new ObjectiveTrigger(triggerConfig.objective);
    this.objectiveConditions = Object.fromEntries(
      this.objectiveTrigger.conditions.map((condition) => [condition, false]),
    );
    this.manualSwitches.forEach((manualSwitch, index) => {
      if (
        manualSwitchConfigs[index].startActive ||
        (index === 0 && levelConfig?.initialSwitchActive)
      ) {
        manualSwitch.setActive(true);
      }
    });
    this.delayedActivation = null;
    this.delayedSwitchActivations = [];
    this.connectTriggers(triggerConfig);

    if (this.levelConfig) {
      this.staticColliders = this.levelConfig.floorSections.map((floor) => ({ ...floor }));
    } else {
      const replacedColliderIds = new Set(["exit-door"]);
      for (const platform of FACILITY_LAYOUT.platforms) {
        replacedColliderIds.add(platform.id);
        replacedColliderIds.add(`${platform.id}-left-support`);
        replacedColliderIds.add(`${platform.id}-right-support`);
      }
      this.staticColliders = createFacilityColliders().filter(
        (collider) => !replacedColliderIds.has(collider.id),
      );
    }
    this.colliders = [];
    this.refreshColliders();
  }

  connectTriggers(triggerConfig) {
    if (triggerConfig.manualSwitches) {
      this.connectConfiguredSwitches(triggerConfig.manualSwitches);
      return;
    }

    const manualTarget = this.timeObjectsById.get(triggerConfig.manualSwitch.targetObjectId);
    if (this.levelConfig) {
      if (typeof manualTarget?.setTriggeredActive !== "function") {
        throw new TypeError("The guided-level switch must target an activatable platform.");
      }
      this.triggerSystem.connect(this.manualSwitch.id, ({ active }) => {
        manualTarget.setTriggeredActive(active);
        this.refreshColliders();
        this.objectiveConditions.manual = active;
        this.updateObjectiveTrigger();
        this.timeControlPanel.announce(
          active
            ? "Platform powered. Its local timeline has been synchronized to the facility clock."
            : "Platform paused by the switch. Press E again to power it.",
        );
      });
      this.triggerSystem.connect(this.manualSwitchProximity.id, ({ active }) => {
        if (active) {
          this.timeControlPanel.announce(
            `Platform switch in range. Press E to ${this.manualSwitch.isActive ? "pause" : "power"} the platform.`,
          );
        }
      });
      this.triggerSystem.connect(this.objectiveTrigger.id, () => {
        this.timeControlPanel.announce("Platform switch circuit active.");
      });
      return;
    }

    const platform = this.timeObjectsById.get(triggerConfig.pressureSwitch.targetObjectId);
    const indicator = this.timeObjectsById.get(triggerConfig.delayedActivation.targetObjectId);
    if (
      typeof manualTarget?.setTriggeredActive !== "function" ||
      typeof platform?.setMotionPaused !== "function" ||
      typeof indicator?.setTriggeredActive !== "function"
    ) {
      throw new TypeError("Trigger configuration targets do not support their requested actions.");
    }

    this.delayedActivation = new TimedActivationTrigger({
      ...triggerConfig.delayedActivation,
      onActivate: () => {
        indicator.setTriggeredActive(true);
        this.triggerSystem.emit(triggerConfig.delayedActivation.id, { active: true });
      },
    });

    this.triggerSystem.connect(this.manualSwitch.id, ({ active }) => {
      manualTarget.setTriggeredActive(active);
      this.refreshColliders();
      this.objectiveConditions.manual = active;
      if (active) {
        this.delayedActivation.schedule();
      } else {
        this.delayedActivation.cancel();
        indicator.setTriggeredActive(false);
      }
      this.updateObjectiveTrigger();
      this.timeControlPanel.announce(
        active
          ? "Platform switch active. The delayed platform is powered; indicator activation is scheduled."
          : "Platform switch inactive. The platform is on standby.",
      );
    });
    this.triggerSystem.connect(this.pressureSwitch.id, ({ active }) => {
      platform.setMotionPaused(active);
      this.refreshColliders();
      this.objectiveConditions.pressure = active;
      this.updateObjectiveTrigger();
      this.timeControlPanel.announce(
        active
          ? "Pressure switch active. Delayed platform paused in place."
          : "Pressure switch released. Delayed platform resumed.",
      );
    });
    this.triggerSystem.connect(this.manualSwitchProximity.id, ({ active }) => {
      if (active) {
        this.timeControlPanel.announce("Platform activation switch in range. Press E to toggle it.");
      }
    });
    this.triggerSystem.connect(triggerConfig.delayedActivation.id, () => {
      this.timeControlPanel.announce("Delayed activation complete. Facility indicator enabled.");
    });
    this.triggerSystem.connect(this.objectiveTrigger.id, () => {
      this.timeControlPanel.announce("Dual-switch circuit conditions met.");
    });
  }

  connectConfiguredSwitches(switchConfigs) {
    for (const switchConfig of switchConfigs) {
      const manualSwitch = this.manualSwitchesById.get(switchConfig.id);
      const target = this.timeObjectsById.get(switchConfig.targetObjectId);
      if (
        !manualSwitch ||
        (typeof target?.setTriggeredActive !== "function" &&
          typeof target?.setTriggeredOpen !== "function")
      ) {
        throw new TypeError(
          `Configured switch "${switchConfig.id}" must target an activatable time object.`,
        );
      }

      const activateTarget = (isActive) => {
        if (typeof target.setTriggeredActive === "function") {
          target.setTriggeredActive(isActive);
        } else {
          target.setTriggeredOpen(isActive);
        }
        this.refreshColliders();
      };
      let delayedActivation = null;
      if (switchConfig.delay > 0) {
        delayedActivation = new TimedActivationTrigger({
          id: `${switchConfig.id}-delayed-reaction`,
          delay: switchConfig.delay,
          onActivate: () => {
            activateTarget(true);
            this.timeControlPanel.announce(
              `${manualSwitch.displayName} reaction complete. ${target.displayName} is active.`,
            );
          },
        });
        this.delayedSwitchActivations.push(delayedActivation);
      }

      this.triggerSystem.connect(manualSwitch.id, ({ active }) => {
        if (!active) {
          delayedActivation?.cancel();
          activateTarget(false);
          return;
        }
        if (delayedActivation) {
          delayedActivation.schedule();
          this.timeControlPanel.announce(
            `${manualSwitch.displayName} engaged. A delayed reaction is in progress.`,
          );
        } else {
          activateTarget(true);
        }
      });

      const proximity = this.manualSwitchProximities.find(
        ({ id }) => id === `${manualSwitch.id}-proximity`,
      );
      this.triggerSystem.connect(proximity.id, ({ active }) => {
        if (active) {
          const expectedSwitchId = this.switchSequence?.expectedSwitchId;
          const sequenceHint =
            expectedSwitchId && expectedSwitchId !== manualSwitch.id
              ? ` Follow the sequence; next activate ${this.manualSwitchesById.get(expectedSwitchId).displayName}.`
              : "";
          this.timeControlPanel.announce(
            `${manualSwitch.displayName} in range. Press E to activate.${sequenceHint}`,
          );
        }
      });
    }
  }

  createPuzzleSystem(puzzleConfig = this.puzzleConfig) {
    const platform = this.timeObjectsById.get(puzzleConfig.platformId);
    const door = this.timeObjectsById.get(puzzleConfig.doorId);
    if (
      typeof platform?.setTriggeredActive !== "function" ||
      typeof door?.setPuzzleLocked !== "function" ||
      !Array.isArray(puzzleConfig.objectives)
    ) {
      throw new TypeError("Puzzle configuration must reference a controllable platform and locked door.");
    }

    const conditions = {
      "platform-activated": () =>
        platform.isTriggeredActive &&
        (!this.isGuidedTutorial ||
          (this.tutorialStep >= 6 &&
            this.tutorialSwitchWasTurnedOff &&
            this.manualSwitch?.isActive === true)),
      "platform-door-synchronized": () => this.isPuzzleSynchronizationValid(),
      "secondary-platform-synchronized": () =>
        this.isSecondaryPlatformSynchronized(),
    };
    const configuredDefinitions = new Map();
    const configuredValidators = {
      "switch-sequence": () => this.switchSequence?.isComplete === true,
      "objects-synchronized": (definition) =>
        this.areConfiguredObjectsSynchronized(definition),
    };
    for (const definition of puzzleConfig.conditionDefinitions ?? []) {
      if (
        !definition ||
        typeof definition.id !== "string" ||
        definition.id.trim().length === 0 ||
        configuredDefinitions.has(definition.id) ||
        Object.hasOwn(conditions, definition.id)
      ) {
        throw new TypeError("Configured puzzle conditions require unique non-empty IDs.");
      }
      const validate = configuredValidators[definition.type];
      if (typeof validate !== "function") {
        throw new TypeError(
          `Unsupported configured puzzle condition type "${definition.type}".`,
        );
      }
      configuredDefinitions.set(definition.id, definition);
      conditions[definition.id] = () => validate(definition);
    }

    const objectives = puzzleConfig.objectives.map(
      ({ id, name, condition, dependsOn }) => {
        const validate = conditions[condition];
        if (typeof validate !== "function") {
          throw new TypeError(`Unsupported puzzle objective condition "${condition}".`);
        }
        return { id, name, validate, dependsOn };
      },
    );

    door.setPuzzleLocked(true);
    return new PuzzleSystem({
      objectives,
      onObjectiveComplete: (status, objectiveId) => {
        const objective = status.objectives.find(({ id }) => id === objectiveId);
        const scoring = GAME_CONFIG.hud.scoring;
        this.score += scoring.objectivePoints;
        this.hud?.announce(`${objective.name}: +${scoring.objectivePoints} points.`);
        this.timeControlPanel.announce(`${objective.name} / OBJECTIVE COMPLETE.`);
        this.audioManager?.playCue("objective");
        this.effectsManager?.emit(
          this.player.x + this.player.width / 2,
          this.player.y,
          "success",
          10,
        );
        if (this.levelConfig && !this.isGuidedTutorial) {
          this.renderTutorialStep();
        }
        if (status.isComplete) {
          door.setPuzzleLocked(false);
          if (this.levelConfig) {
            door.setTriggeredOpen(true);
          }
          this.refreshColliders();
          this.timeControlPanel.announce("Synchronization successful. Exit gate unlocked.");
          const timeBonus = Math.floor(
            Math.max(0, scoring.timeBonusParSeconds - this.elapsedTime) *
              scoring.timeBonusPointsPerSecond,
          );
          const completionAward = scoring.completionBonus + timeBonus;
          this.score += completionAward;
          this.hud?.announce(
            `Puzzle complete: +${scoring.completionBonus} completion bonus and +${timeBonus} time bonus.`,
          );
          this.audioManager?.playCue("complete");
        }
      },
    });
  }

  areConfiguredObjectsSynchronized(definition) {
    if (
      !Array.isArray(definition.objectIds) ||
      definition.objectIds.length < 2 ||
      definition.objectIds.some((id) => !this.timeObjectsById.has(id))
    ) {
      throw new TypeError(
        `Puzzle condition "${definition.id}" must reference at least two registered time objects.`,
      );
    }
    const objects = definition.objectIds.map((id) => this.timeObjectsById.get(id));
    if (
      definition.requireActive &&
      objects.some(
        (object) =>
          typeof object.isTriggeredActive === "boolean" &&
          !object.isTriggeredActive,
      )
    ) {
      return false;
    }
    for (const position of definition.positions ?? []) {
      const object = this.timeObjectsById.get(position.id);
      if (
        !(object instanceof TimePlatform) ||
        !isWithinTolerance(object.y, position.y, position.tolerance)
      ) {
        return false;
      }
    }
    for (const doorId of definition.scheduledDoorIds ?? []) {
      const scheduledDoor = this.timeObjectsById.get(doorId);
      if (!(scheduledDoor instanceof TimeDoor) || !scheduledDoor.isScheduledOpen) {
        return false;
      }
    }
    return areObjectsSynchronized(
      objects,
      definition.toleranceSeconds ??
        this.puzzleConfig.synchronizationToleranceSeconds,
    );
  }

  isPuzzleSynchronizationValid() {
    const { platformId, doorId, platformTargetY, platformPositionTolerance,
      synchronizationToleranceSeconds } = this.puzzleConfig;
    const platform = this.timeObjectsById.get(platformId);
    const door = this.timeObjectsById.get(doorId);
    const targetOffset = this.levelConfig?.targetPlatformOffset;
    return (
      platform.isTriggeredActive &&
      isWithinTolerance(platform.y, platformTargetY, platformPositionTolerance) &&
      door.isScheduledOpen &&
      (!Number.isFinite(targetOffset) ||
        Math.abs(platform.timeline.targetOffset - targetOffset) < 1e-9) &&
      areObjectsSynchronized(
        [platform, door],
        synchronizationToleranceSeconds,
      )
    );
  }

  isSecondaryPlatformSynchronized() {
    const condition = this.puzzleConfig.secondarySynchronization;
    if (!condition) {
      return false;
    }
    const platform = this.timeObjectsById.get(condition.platformId);
    const primaryPlatform = this.timeObjectsById.get(condition.primaryPlatformId);
    return (
      platform?.isTriggeredActive === true &&
      primaryPlatform?.isTriggeredActive === true &&
      isWithinTolerance(
        platform.y,
        condition.platformTargetY,
        condition.platformPositionTolerance,
      ) &&
      isWithinTolerance(
        primaryPlatform.y,
        this.puzzleConfig.platformTargetY,
        this.puzzleConfig.platformPositionTolerance,
      ) &&
      areObjectsSynchronized(
        [platform, primaryPlatform],
        this.puzzleConfig.synchronizationToleranceSeconds,
      )
    );
  }

  updateObjectiveTrigger() {
    if (this.objectiveTrigger.update(this.objectiveConditions)) {
      this.triggerSystem.emit(this.objectiveTrigger.id, { active: true });
    }
  }

  createTimeObjects(timeOffsetSystem) {
    if (this.levelConfig?.platforms) {
      const platforms = this.levelConfig.platforms.map((platformConfig) => {
        const platform = new TimePlatform({
          ...platformConfig,
          timeOffsetSystem,
          movementDuration:
            platformConfig.movementDuration ??
            this.puzzleConfig.platformMovementDuration,
          waitingDuration:
            platformConfig.waitingDuration ??
            this.puzzleConfig.platformWaitingDuration,
        });
        this.timeObjectsById.set(platform.id, platform);
        return platform;
      });
      const doorConfigs =
        this.levelConfig.doors ??
        (this.levelConfig.door ? [this.levelConfig.door] : []);
      const doors = doorConfigs.map((doorConfig) => {
        const door = new TimeDoor({
          ...doorConfig,
          timeOffsetSystem,
          activationDelay:
            doorConfig.activationDelay ??
            this.puzzleConfig.doorActivationDelay,
          activationDuration:
            doorConfig.activationDuration ??
            this.puzzleConfig.doorActivationDuration,
          deactivationDelay:
            doorConfig.deactivationDelay ??
            this.puzzleConfig.doorDeactivationDelay,
          puzzleLocked:
            doorConfig.id === this.puzzleConfig.doorId ||
            doorConfig.puzzleLocked === true,
        });
        this.timeObjectsById.set(door.id, door);
        return door;
      });
      const hazards = (this.levelConfig.hazards ?? []).map((hazardConfig) => {
        const hazard = new TimeHazard({ ...hazardConfig, timeOffsetSystem });
        this.timeObjectsById.set(hazard.id, hazard);
        return hazard;
      });
      const obstacles = (this.levelConfig.obstacles ?? []).map((obstacleConfig) => {
        const obstacle = new TimeMovingObstacle({
          ...obstacleConfig,
          timeOffsetSystem,
        });
        this.timeObjectsById.set(obstacle.id, obstacle);
        return obstacle;
      });
      const lights = (this.levelConfig.lights ?? []).map((lightConfig) => {
        const light = new TimeControlledLight({
          ...lightConfig,
          timeOffsetSystem,
        });
        this.timeObjectsById.set(light.id, light);
        return light;
      });
      return [...platforms, ...doors, ...obstacles, ...hazards, ...lights];
    }
    if (this.levelConfig) {
      const { platform: platformConfig, door: doorConfig } = this.levelConfig;
      const platform = new TimePlatform({
        ...platformConfig,
        timeOffsetSystem,
        movementDuration: this.puzzleConfig.platformMovementDuration,
        waitingDuration: this.puzzleConfig.platformWaitingDuration,
      });
      const door = new TimeDoor({
        ...doorConfig,
        timeOffsetSystem,
        activationDelay: this.puzzleConfig.doorActivationDelay,
        activationDuration: this.puzzleConfig.doorActivationDuration,
        deactivationDelay: this.puzzleConfig.doorDeactivationDelay,
        puzzleLocked: true,
      });
      this.timeObjectsById.set(platform.id, platform);
      this.timeObjectsById.set(door.id, door);
      return [platform, door];
    }

    const settings = GAME_CONFIG.timeObjects;
    const puzzleConfig = this.puzzleConfig;
    const support = FACILITY_LAYOUT.platformSupport;
    const platforms = FACILITY_LAYOUT.platforms.map((platform, index) => {
      const isPuzzlePlatform = platform.id === puzzleConfig.platformId;
      const object = new TimePlatform({
        ...platform,
        displayName: platform.label,
        timeOffsetSystem,
        timeOffset: settings.platformOffsets[index],
        height: FACILITY_LAYOUT.platformSurfaceHeight,
        axis: "y",
        movementDistance: settings.platformMovementDistance,
        movementDuration: isPuzzlePlatform
          ? puzzleConfig.platformMovementDuration
          : settings.platformMovementDuration,
        waitingDuration: isPuzzlePlatform
          ? puzzleConfig.platformWaitingDuration
          : settings.platformWaitingDuration,
        startActivated: !isPuzzlePlatform,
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
      activationDelay: puzzleConfig.doorActivationDelay,
      activationDuration: puzzleConfig.doorActivationDuration,
      deactivationDelay: puzzleConfig.doorDeactivationDelay,
      puzzleLocked: doorLayout.id === puzzleConfig.doorId,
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
    const hazard = new TimeHazard({
      ...GAME_CONFIG.hazards.testBay,
      timeOffsetSystem,
    });

    for (const object of [door, obstacle, timeSwitch, indicator, hazard]) {
      this.timeObjectsById.set(object.id, object);
    }
    return [...platforms, door, obstacle, timeSwitch, indicator, hazard];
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
    this.restartLevel();
    this.titleScreen.hidden = true;
    this.playingScreen.hidden = false;
    if (this.playingSectorLabel) {
      this.playingSectorLabel.textContent = this.levelConfig
        ? `SECTOR ${String(this.levelConfig.levelNumber).padStart(2, "0")} / ${this.levelConfig.label}`
        : "SECTOR 01 / OBJECT TIMELINE TEST BAY";
    }
    if (this.playingHeading) {
      this.playingHeading.textContent =
        this.levelConfig?.arenaTitle ?? "TEMPORAL RESEARCH FACILITY";
    }
    this.playingScreen.classList.remove("time-control-active");
    this.playingScreen.classList.remove("level-enter");
    void this.playingScreen.offsetWidth;
    this.playingScreen.classList.add("level-enter");
    this.timeControlPanel.hide();
    if (this.tutorialPanel) {
      this.tutorialPanel.hidden = !this.levelConfig;
    }
    this.hud?.show();
    this.playingScreen.focus({ preventScroll: true });
  }

  exit() {
    this.selectedTimeObject = null;
    this.isAdjustingTimeOffset = false;
    this.playingScreen.classList.remove("time-control-active");
    this.timeControlPanel.hide();
    if (this.tutorialPanel) {
      this.tutorialPanel.hidden = true;
    }
    if (this.levelCompleteScreen) {
      this.levelCompleteScreen.hidden = true;
    }
    this.hud?.hide();
  }

  update(deltaTime, context) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Playing-state delta time must be finite and non-negative.");
    }
    if (this.isPaused || this.isLevelComplete) {
      this.effectsManager?.update(deltaTime);
      this.updateHud();
      return;
    }
    this.effectsManager?.update(deltaTime);
    this.elapsedTime += deltaTime;
    const input = context.input;
    this.hazardRecoveryTime = Math.max(0, this.hazardRecoveryTime - deltaTime);
    this.hazardFailureFeedbackTime = Math.max(
      0,
      this.hazardFailureFeedbackTime - deltaTime,
    );
    let suppressPlayerInput = this.isAdjustingTimeOffset;
    for (const manualSwitch of this.manualSwitches) {
      manualSwitch.update(deltaTime);
    }
    const wasGrounded = this.player.isGrounded;
    const jumpPressed = wasAnyKeyPressed(input, GAME_CONFIG.controls.jump);

    if (input.wasPointerPressed()) {
      const pointer = input.getPointerPosition();
      const object = pointer.inside ? this.getTimeObjectAt(pointer.x, pointer.y) : null;
      if (object) {
        this.selectTimeObject(object);
        suppressPlayerInput = true;
      }
    }

    if (input.wasKeyPressed(GAME_CONFIG.controls.interact)) {
      const device = GAME_CONFIG.interaction.timeControl;
      const playerCenterX = this.player.x + this.player.width / 2;
      const playerCenterY = this.player.y + this.player.height / 2;
      const deviceDistance = Math.hypot(
        playerCenterX - device.x,
        playerCenterY - device.y,
      );
      const nearestObject = this.getNearestTimeObject();
      const objectDistance = nearestObject
        ? getDistanceToObject(nearestObject, playerCenterX, playerCenterY)
        : Number.POSITIVE_INFINITY;
      const nearestManualSwitch = this.getNearestManualSwitch(
        playerCenterX,
        playerCenterY,
      );
      const switchDistance = nearestManualSwitch
        ? getDistanceToObject(
            nearestManualSwitch,
            playerCenterX,
            playerCenterY,
          )
        : Number.POSITIVE_INFINITY;
      if (
        !this.isAdjustingTimeOffset &&
        nearestManualSwitch &&
        switchDistance <= nearestManualSwitch.interactionRange &&
        (this.levelConfig || (switchDistance < objectDistance && switchDistance < deviceDistance))
      ) {
        suppressPlayerInput = true;
        if (this.isGuidedTutorial && this.tutorialStep < 6) {
          this.timeControlPanel.announce("Finish the platform timing lesson before operating the switch.");
        } else {
          this.activateManualSwitch(nearestManualSwitch);
        }
      } else if (
        nearestObject &&
        (deviceDistance > device.range || objectDistance < deviceDistance)
      ) {
        this.selectTimeObject(nearestObject);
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
    if (jumpPressed && this.player.state === "jumping") {
      this.audioManager?.playCue("jump");
      this.effectsManager?.emit(
        this.player.x + this.player.width / 2,
        this.player.y + this.player.height,
        "dust",
        5,
      );
    }
    if (this.hazardRecoveryTime === 0) {
      const collidedHazard = this.hazards.find(
        (hazard) =>
          hazard.isDangerous && rectanglesOverlap(this.player, hazard.bounds),
      );
      if (collidedHazard) {
        this.handleHazardContact(collidedHazard);
        this.updateHud();
        return;
      }
    }
    for (let index = 0; index < this.manualSwitches.length; index += 1) {
      const manualSwitch = this.manualSwitches[index];
      const proximityTrigger = this.manualSwitchProximities[index];
      const proximity = proximityTrigger.update(this.player);
      this.switchProximityStates.set(manualSwitch.id, proximity.isInside);
      if (proximity.entered || proximity.exited) {
        this.triggerSystem.emit(proximityTrigger.id, {
          active: proximity.isInside,
        });
      }
    }
    this.isTutorialSwitchNearby = [...this.switchProximityStates.values()].some(Boolean);
    if (this.pressureSwitch?.update(this.player)) {
      this.triggerSystem.emit(this.pressureSwitch.id, {
        active: this.pressureSwitch.isActive,
      });
    }
    this.delayedActivation?.update(deltaTime);
    for (const activation of this.delayedSwitchActivations) {
      activation.update(deltaTime);
    }
    this.puzzleSystem.update({
      platform: this.timeObjectsById.get(this.puzzleConfig.platformId),
      door: this.timeObjectsById.get(this.puzzleConfig.doorId),
    });
    if (this.isGuidedTutorial) {
      this.updateTutorial({ wasGrounded, jumpPressed });
    }
    if (
      this.levelConfig?.exitTrigger &&
      this.puzzleSystem.getStatus().isComplete &&
      (!this.isGuidedTutorial || this.tutorialStep === 9) &&
      rectanglesOverlap(this.player, this.levelConfig.exitTrigger)
    ) {
      this.completeLevel();
    }
    this.updateHud();
  }

  handleHazardContact(hazard) {
    this.physicsSystem.respawn(this.player);
    this.audioManager?.playCue("hazard");
    this.effectsManager?.emit(hazard.x + hazard.width / 2, hazard.y, "hazard", 12);
    this.effectsManager?.flash(0.18);
    this.hazardRecoveryTime = GAME_CONFIG.hazards.recoveryDuration;
    this.hazardFailureFeedbackTime = GAME_CONFIG.hazards.failureFeedbackDuration;

    this.selectedTimeObject = null;
    this.isAdjustingTimeOffset = false;
    this.playingScreen.classList.remove("time-control-active");
    this.timeControlPanel.hide();

    this.resetManualSwitches();
    this.pressureSwitch?.setActive(false);
    this.objectiveConditions.manual = false;
    this.objectiveConditions.pressure = false;
    this.delayedActivation?.cancel();
    for (const activation of this.delayedSwitchActivations) {
      activation.cancel();
    }
    this.objectiveTrigger.reset();

    if (this.levelConfig) {
      for (const object of this.timeObjects) {
        if (object instanceof TimePlatform) {
          object.setMotionPaused(false);
          object.setTriggeredActive(object.startActivated);
        } else if (object instanceof TimeDoor) {
          object.setPuzzleLocked(object.id === this.puzzleConfig.doorId);
          object.setTriggeredOpen(false);
        } else if (object instanceof TimeControlledLight) {
          object.setTriggeredActive(false);
        }
        object.reset({ duration: 0 });
        object.update();
      }
    } else {
      const platform = this.timeObjectsById.get(this.puzzleConfig.platformId);
      platform.setMotionPaused(false);
      platform.setTriggeredActive(false);
      platform.reset({ duration: 0 });
      platform.update();

      const indicator = this.timeObjectsById.get("facility-indicator");
      indicator.setTriggeredActive(false);
      const door = this.timeObjectsById.get(this.puzzleConfig.doorId);
      door.setPuzzleLocked(true);
      door.reset({ duration: 0 });
      door.update();
    }

    this.puzzleSystem.reset();
    this.renderTutorialStep();
    this.refreshColliders();
    this.timeControlPanel.announce(
      `${hazard.displayName} contact. Safe respawn; puzzle objectives reset. Watch the warning window.`,
    );
  }

  resetManualSwitches() {
    this.manualSwitches.forEach((manualSwitch, index) => {
      manualSwitch.reset();
      const switchConfig = this.manualSwitchConfigs[index];
      if (
        switchConfig.startActive ||
        (index === 0 && this.levelConfig?.initialSwitchActive)
      ) {
        manualSwitch.setActive(true);
      }
      this.switchProximityStates.set(manualSwitch.id, false);
      this.manualSwitchProximities[index].isInside = false;
    });
    this.isTutorialSwitchNearby = false;
    this.switchSequence?.reset();
  }

  restartLevel() {
    const wasLevelComplete = this.isLevelComplete;
    this.timeOffsetSystem.resetAll();
    this.player.reset();
    this.elapsedTime = 0;
    this.score = 0;
    this.isPaused = false;
    this.isLevelComplete = false;
    this.hazardRecoveryTime = 0;
    this.hazardFailureFeedbackTime = 0;
    this.selectedTimeObject = null;
    this.isAdjustingTimeOffset = false;
    this.tutorialStep = 0;
    this.tutorialAdjustmentDirections.clear();
    this.tutorialJumpObserved = false;
    this.tutorialSwitchWasTurnedOff = false;
    this.tutorialPlatformObservationY = null;
    this.playingScreen.classList?.remove("time-control-active");
    this.timeControlPanel.hide();
    if (this.levelCompleteScreen) {
      this.levelCompleteScreen.hidden = true;
    }
    if (wasLevelComplete) {
      this.playingScreen.focus({ preventScroll: true });
    }

    this.resetManualSwitches();
    this.pressureSwitch?.setActive(false);
    this.delayedActivation?.cancel();
    for (const activation of this.delayedSwitchActivations) {
      activation.cancel();
    }
    for (const condition of this.objectiveTrigger.conditions) {
      this.objectiveConditions[condition] = false;
    }
    this.objectiveTrigger.reset();
    this.puzzleSystem.reset();

    for (const object of this.timeObjects) {
      if (object instanceof TimePlatform) {
        object.motionPaused = false;
        object.isTriggeredActive = object.startActivated;
      } else if (object instanceof TimeDoor) {
        object.setPuzzleLocked(object.id === this.puzzleConfig.doorId);
        object.setTriggeredOpen(false);
      } else if (object instanceof TimeControlledLight) {
        object.setTriggeredActive(false);
      }
      object.update();
    }
    this.refreshColliders();
    this.hud?.announce("Level restarted. Timer and score reset.");
    this.renderTutorialStep();
    this.updateHud();
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    this.hud?.announce(this.isPaused ? "Game paused." : "Game resumed.");
    this.updateHud();
    return this.isPaused;
  }

  updateHud() {
    if (!this.hud) {
      return;
    }
    const status = this.puzzleSystem.getStatus();
    const selectedObject = this.selectedTimeObject;
    this.hud.update({
      elapsedTime: this.elapsedTime,
      score: this.score,
      levelLabel: this.levelConfig?.label ?? GAME_CONFIG.hud.levelLabel,
      playerStatus:
        this.player.respawnFeedbackTime > 0
          ? "SAFE RESPAWN"
          : this.player.state.toUpperCase(),
      selectedObject: selectedObject?.displayName ?? "NONE",
      selectedOffset: selectedObject ? selectedObject.timeline.timeOffset : null,
      completedObjectives: status.completedCount,
      totalObjectives: status.totalCount,
      isSynchronized: this.isPuzzleSynchronizationValid(),
      isPaused: this.isPaused,
    });
  }

  renderTutorialStep() {
    if (!this.levelConfig || !this.tutorialStepLabel || !this.tutorialMessage) {
      return;
    }
    if (!this.isGuidedTutorial) {
      const status = this.puzzleSystem.getStatus();
      if (this.switchSequence && !this.switchSequence.isComplete) {
        const expectedSwitch = this.manualSwitchesById.get(
          this.switchSequence.expectedSwitchId,
        );
        this.tutorialStepLabel.textContent =
          `LEVEL ${String(this.levelConfig.levelNumber).padStart(2, "0")} / SWITCH ${this.switchSequence.currentStep + 1} OF ${this.switchSequence.switchIds.length}`;
        this.tutorialMessage.textContent =
          `${this.levelConfig.introduction} ${this.levelConfig.hints[0]} Next control: ${expectedSwitch.displayName}.`;
        return;
      }
      const hintIndex = Math.min(status.completedCount, this.levelConfig.hints.length - 1);
      this.tutorialStepLabel.textContent =
        `LEVEL ${String(this.levelConfig.levelNumber).padStart(2, "0")} / ${this.levelConfig.label} ${status.completedCount} / ${status.totalCount}`;
      this.tutorialMessage.textContent =
        status.completedCount === 0
          ? `${this.levelConfig.introduction} ${this.levelConfig.hints[hintIndex]}`
          : this.levelConfig.hints[hintIndex];
      return;
    }
    this.tutorialStepLabel.textContent =
      `GUIDED OBJECTIVE ${this.tutorialStep + 1} / ${this.levelConfig.tutorialSteps.length}`;
    this.tutorialMessage.textContent =
      this.levelConfig.tutorialSteps[this.tutorialStep];
  }

  advanceTutorial(step = this.tutorialStep + 1) {
    if (!this.levelConfig || step <= this.tutorialStep) {
      return false;
    }
    this.tutorialStep = Math.min(step, this.levelConfig.tutorialSteps.length - 1);
    if (this.tutorialStep === 5) {
      this.tutorialPlatformObservationY =
        this.timeObjectsById.get(this.puzzleConfig.platformId).y;
    }
    this.renderTutorialStep();
    return true;
  }

  updateTutorial({ wasGrounded, jumpPressed }) {
    if (this.tutorialStep === 0 && this.player.x >= GAME_CONFIG.player.startX + 100) {
      this.advanceTutorial();
    } else if (this.tutorialStep === 1) {
      if (wasGrounded && jumpPressed && !this.player.isGrounded) {
        this.tutorialJumpObserved = true;
      } else if (this.tutorialJumpObserved && this.player.isGrounded) {
        this.advanceTutorial();
      }
    } else if (
      this.tutorialStep === 2 &&
      getDistanceToObject(
        this.timeObjectsById.get(this.puzzleConfig.platformId),
        this.player.x + this.player.width / 2,
        this.player.y + this.player.height / 2,
      ) <= 80
    ) {
      this.advanceTutorial();
    } else if (
      this.tutorialStep === 5 &&
      this.tutorialPlatformObservationY !== null &&
      Math.abs(
        this.timeObjectsById.get(this.puzzleConfig.platformId).y -
          this.tutorialPlatformObservationY,
      ) >= 8
    ) {
      this.advanceTutorial();
    } else if (this.tutorialStep === 6) {
      if (!this.manualSwitch.isActive) {
        this.tutorialSwitchWasTurnedOff = true;
        this.tutorialMessage.textContent =
          "The switch paused the platform. Press E again to power it and continue.";
      } else if (this.tutorialSwitchWasTurnedOff) {
        this.advanceTutorial();
      }
    } else if (
      this.tutorialStep === 7 &&
      this.puzzleSystem.getStatus().isComplete
    ) {
      this.advanceTutorial();
    } else if (
      this.tutorialStep === 8 &&
      this.player.x >=
        this.levelConfig.door.x - this.player.width &&
      !this.timeObjectsById.get(this.puzzleConfig.doorId).isPuzzleLocked
    ) {
      this.advanceTutorial();
    }

  }

  completeLevel() {
    if (this.isLevelComplete) {
      return false;
    }
    this.isLevelComplete = true;
    this.levelCompleteScreen.hidden = false;
    if (this.levelCompleteCopy && this.levelConfig?.completion) {
      this.levelCompleteCopy.label.textContent = this.levelConfig.completion.label;
      this.levelCompleteCopy.title.textContent = this.levelConfig.completion.title;
      this.levelCompleteCopy.message.textContent = this.levelConfig.completion.message;
    }
    this.levelCompleteRestartButton.focus();
    this.hud?.announce(`${this.levelConfig?.label ?? "Level"} complete. The exit is reached.`);
    this.audioManager?.playCue("complete");
    this.effectsManager?.emit(
      this.player.x + this.player.width / 2,
      this.player.y,
      "success",
      16,
    );
    this.updateHud();
    this.onLevelComplete?.({ levelConfig: this.levelConfig, state: this });
    return true;
  }

  getNearestManualSwitch(x, y) {
    let nearestSwitch = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const manualSwitch of this.manualSwitches) {
      const distance = getDistanceToObject(manualSwitch, x, y);
      if (distance < nearestDistance) {
        nearestSwitch = manualSwitch;
        nearestDistance = distance;
      }
    }
    return nearestSwitch;
  }

  activateManualSwitch(manualSwitch) {
    if (this.switchSequence) {
      const sequenceResult = this.switchSequence.activate(manualSwitch.id);
      if (!sequenceResult.accepted) {
        const expectedSwitch = this.manualSwitchesById.get(
          sequenceResult.expectedSwitchId,
        );
        this.timeControlPanel.announce(
          expectedSwitch
            ? `Sequence order is required. Activate ${expectedSwitch.displayName} next.`
            : "The switch sequence is already complete.",
        );
        return false;
      }
      if (!manualSwitch.interact()) {
        throw new Error("An accepted sequence switch could not be activated.");
      }
      this.renderTutorialStep();
    } else if (!manualSwitch.interact()) {
      this.timeControlPanel.announce(
        "Manual switch is cooling down. Try again shortly.",
      );
      return false;
    }

    this.triggerSystem.emit(manualSwitch.id, {
      active: manualSwitch.isActive,
    });
    this.audioManager?.playCue("switch");
    this.effectsManager?.emit(
      manualSwitch.x + manualSwitch.width / 2,
      manualSwitch.y,
      "clock",
      8,
    );
    return true;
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
    if (
      this.isGuidedTutorial &&
      (this.tutorialStep < 3 || object.id !== this.puzzleConfig.platformId)
    ) {
      this.timeControlPanel.announce("Approach the delayed platform when the tutorial directs you.");
      return false;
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
    if (this.isGuidedTutorial && this.tutorialStep === 3) {
      this.advanceTutorial(4);
    }
    return true;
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
    this.audioManager?.playCue("offset");
    this.effectsManager?.emit(
      this.selectedTimeObject.x + (this.selectedTimeObject.width ?? 0) / 2,
      this.selectedTimeObject.y,
      targetOffset >= 0 ? "delayed" : "advanced",
      5,
    );
    if (
      this.levelConfig &&
      this.tutorialStep === 4 &&
      this.selectedTimeObject.id === this.puzzleConfig.platformId
    ) {
      this.tutorialAdjustmentDirections.add(direction);
    }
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
    if (
      this.levelConfig &&
      this.tutorialStep === 4 &&
      this.tutorialAdjustmentDirections.size === 2
    ) {
      this.advanceTutorial(5);
    }
  }

  render(renderer) {
    drawPuzzleStatus(
      renderer,
      this.puzzleSystem.getStatus(),
      this.puzzleConfig.synchronizationToleranceSeconds,
      this.isPuzzleSynchronizationValid(),
      this.levelConfig?.label ?? "TEST BAY",
      this.levelConfig ? "EXIT GATE" : "EXIT",
    );
    if (this.pressureSwitch) {
      this.manualSwitch.render(renderer, { nearby: this.manualSwitchProximity.isInside });
      const playerCenterX = this.player.x + this.player.width / 2;
      const playerCenterY = this.player.y + this.player.height / 2;
      const pressureDistance = getDistanceToObject(
        this.pressureSwitch,
        playerCenterX,
        playerCenterY,
      );
      this.pressureSwitch.render(renderer, {
        nearby: pressureDistance <= GAME_CONFIG.timeOffsetControl.interactionRange,
      });
    }
    this.player.render(renderer);
    if (!this.levelConfig && this.objectiveTrigger.isComplete) {
      renderer.drawText(
        "DUAL-SWITCH CIRCUIT / CONDITIONS MET",
        GAME_CONFIG.canvas.width / 2,
        GAME_CONFIG.canvas.height - 22,
        GAME_CONFIG.colors.green,
        "9px monospace",
        "center",
      );
    }
    if (!this.levelConfig && this.hazardFailureFeedbackTime > 0) {
      renderer.drawRectangle(
        390,
        GAME_CONFIG.canvas.height - 82,
        500,
        58,
        "rgba(12, 20, 30, 0.94)",
        GAME_CONFIG.colors.hazard,
        2,
      );
      renderer.drawText(
        "HAZARD CONTACT / SAFE RESPAWN",
        GAME_CONFIG.canvas.width / 2,
        GAME_CONFIG.canvas.height - 57,
        GAME_CONFIG.colors.hazard,
        "10px monospace",
        "center",
      );
      renderer.drawText(
        "PUZZLE CIRCUIT RESET / RECOVERY WINDOW",
        GAME_CONFIG.canvas.width / 2,
        GAME_CONFIG.canvas.height - 39,
        GAME_CONFIG.colors.facilityText,
        "8px monospace",
        "center",
      );
    }
    this.effectsManager?.render(renderer);
  }
}

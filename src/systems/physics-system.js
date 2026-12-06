import { GAME_CONFIG } from "../config.js";
import { resolveHorizontalCollision, resolveVerticalCollision } from "./collision.js";

function approach(value, target, amount) {
  if (value < target) {
    return Math.min(value + amount, target);
  }
  return Math.max(value - amount, target);
}

function colliderAt(collider, progress) {
  const previousX = Number.isFinite(collider.previousX) ? collider.previousX : collider.x;
  const previousY = Number.isFinite(collider.previousY) ? collider.previousY : collider.y;
  return {
    id: collider.id,
    x: previousX + (collider.x - previousX) * progress,
    y: previousY + (collider.y - previousY) * progress,
    width: collider.width,
    height: collider.height,
  };
}

export class PhysicsSystem {
  constructor(config = GAME_CONFIG.player) {
    this.config = config;
  }

  update(player, deltaTime, intent, colliders = []) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Physics delta time must be a finite, non-negative number.");
    }
    if (!player || !intent || !Array.isArray(colliders)) {
      throw new TypeError("Physics updates require a player, input intent, and collider array.");
    }
    if (
      !Number.isFinite(intent.direction) ||
      typeof intent.jumpPressed !== "boolean"
    ) {
      throw new TypeError("Physics input intent requires a finite direction and boolean jump flag.");
    }

    const direction = Math.max(-1, Math.min(1, intent.direction));
    if (direction !== 0) {
      player.facing = direction;
    }

    if (player.isGrounded && intent.jumpPressed) {
      player.velocityY = -this.config.jumpVelocity;
      player.isGrounded = false;
      player.groundPlatformId = null;
    }

    if (player.y > this.config.respawnThresholdY) {
      this.respawn(player);
      return true;
    }
    if (deltaTime === 0) {
      return false;
    }

    const stepCount = Math.max(1, Math.ceil(deltaTime / this.config.maxPhysicsStep));
    const stepTime = deltaTime / stepCount;
    for (let step = 0; step < stepCount; step += 1) {
      const progressStart = step / stepCount;
      const progressEnd = (step + 1) / stepCount;
      const groundedPlatformId = player.groundPlatformId;

      const acceleration = player.isGrounded ? this.config.acceleration : this.config.airAcceleration;
      const friction = player.isGrounded ? this.config.friction : this.config.airFriction;
      if (direction === 0) {
        player.velocityX = approach(player.velocityX, 0, friction * stepTime);
      } else {
        player.velocityX = approach(
          player.velocityX,
          direction * this.config.moveSpeed,
          acceleration * stepTime,
        );
      }

      if (groundedPlatformId !== null) {
        for (const collider of colliders) {
          if (collider.id !== groundedPlatformId) {
            continue;
          }
          const previous = colliderAt(collider, progressStart);
          const current = colliderAt(collider, progressEnd);
          player.x += current.x - previous.x;
          player.y += current.y - previous.y;
          break;
        }
      }

      player.isGrounded = false;
      player.groundPlatformId = null;

      const previousX = player.x;
      player.x += player.velocityX * stepTime;
      for (const collider of colliders) {
        const previous = colliderAt(collider, progressStart);
        const current = colliderAt(collider, progressEnd);
        if (resolveHorizontalCollision(player, previous, current, previousX)) {
          player.velocityX = 0;
        }
      }
      this.resolveArenaBounds(player);

      const previousY = player.y;
      player.velocityY = Math.min(
        player.velocityY + this.config.gravity * stepTime,
        this.config.maxFallSpeed,
      );
      player.y += player.velocityY * stepTime;
      for (const collider of colliders) {
        const previous = colliderAt(collider, progressStart);
        const current = colliderAt(collider, progressEnd);
        resolveVerticalCollision(player, previous, current, previousY);
      }

      if (player.y < this.config.ceilingY) {
        player.y = this.config.ceilingY;
        player.velocityY = Math.max(0, player.velocityY);
      }
      if (player.y > this.config.respawnThresholdY) {
        this.respawn(player);
        return true;
      }
    }
    return false;
  }

  resolveArenaBounds(player) {
    if (player.x < this.config.minX) {
      player.x = this.config.minX;
      player.velocityX = Math.max(0, player.velocityX);
    }
    const rightEdge = this.config.maxX - player.width;
    if (player.x > rightEdge) {
      player.x = rightEdge;
      player.velocityX = Math.min(0, player.velocityX);
    }
  }

  respawn(player) {
    player.x = this.config.startX;
    player.y = this.config.floorY - player.height;
    player.velocityX = 0;
    player.velocityY = 0;
    player.isGrounded = true;
    player.groundPlatformId = null;
    player.respawnCount += 1;
    player.respawnFeedbackTime = 1.5;
    player.interactionMessage = "";
    player.interactionFeedbackTime = 0;
    player.deviceActiveTime = 0;
  }
}

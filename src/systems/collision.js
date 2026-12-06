function assertRectangle(rectangle, name) {
  if (
    !rectangle ||
    !Number.isFinite(rectangle.x) ||
    !Number.isFinite(rectangle.y) ||
    !Number.isFinite(rectangle.width) ||
    !Number.isFinite(rectangle.height) ||
    rectangle.width < 0 ||
    rectangle.height < 0
  ) {
    throw new TypeError(`${name} must have finite coordinates and non-negative dimensions.`);
  }
}

export function rectanglesOverlap(first, second) {
  assertRectangle(first, "The first rectangle");
  assertRectangle(second, "The second rectangle");
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

export function resolveHorizontalCollision(body, previousCollider, currentCollider, previousX = body.x) {
  assertRectangle(body, "The moving body");
  assertRectangle(previousCollider, "The previous collider");
  assertRectangle(currentCollider, "The current collider");
  if (!Number.isFinite(previousX)) {
    throw new TypeError("The body's previous X coordinate must be finite.");
  }

  if (
    body.y >= currentCollider.y + currentCollider.height ||
    body.y + body.height <= currentCollider.y
  ) {
    return null;
  }

  const previousRight = previousX + body.width;
  const currentRight = body.x + body.width;
  const previousColliderRight = previousCollider.x + previousCollider.width;
  const currentColliderRight = currentCollider.x + currentCollider.width;

  if (previousRight <= previousCollider.x && currentRight > currentCollider.x) {
    body.x = currentCollider.x - body.width;
    return "right";
  }
  if (previousX >= previousColliderRight && body.x < currentColliderRight) {
    body.x = currentColliderRight;
    return "left";
  }
  if (rectanglesOverlap(body, currentCollider)) {
    const penetrationFromLeft = currentRight - currentCollider.x;
    const penetrationFromRight = currentColliderRight - body.x;
    if (penetrationFromLeft <= penetrationFromRight) {
      body.x = currentCollider.x - body.width;
      return "right";
    }
    body.x = currentColliderRight;
    return "left";
  }
  return null;
}

export function resolveVerticalCollision(body, previousCollider, currentCollider, previousY = body.y) {
  assertRectangle(body, "The moving body");
  assertRectangle(previousCollider, "The previous collider");
  assertRectangle(currentCollider, "The current collider");
  if (!Number.isFinite(previousY)) {
    throw new TypeError("The body's previous Y coordinate must be finite.");
  }

  if (body.x + body.width <= currentCollider.x || body.x >= currentCollider.x + currentCollider.width) {
    return null;
  }

  const previousRelativeBottom = previousY + body.height - previousCollider.y;
  const currentRelativeBottom = body.y + body.height - currentCollider.y;
  const previousColliderBottom = previousCollider.y + previousCollider.height;
  const currentColliderBottom = currentCollider.y + currentCollider.height;

  if (
    previousRelativeBottom <= 0 &&
    currentRelativeBottom >= 0 &&
    currentRelativeBottom > previousRelativeBottom
  ) {
    body.y = currentCollider.y - body.height;
    body.velocityY = 0;
    body.isGrounded = true;
    body.groundPlatformId = currentCollider.id ?? null;
    return "top";
  }
  const previousRelativeTop = previousY - previousColliderBottom;
  const currentRelativeTop = body.y - currentColliderBottom;
  if (
    previousRelativeTop >= 0 &&
    currentRelativeTop <= 0 &&
    currentRelativeTop < previousRelativeTop
  ) {
    body.y = currentColliderBottom;
    body.velocityY = 0;
    return "bottom";
  }

  if (rectanglesOverlap(body, currentCollider)) {
    const penetrationFromTop = body.y + body.height - currentCollider.y;
    const penetrationFromBottom = currentColliderBottom - body.y;
    if (body.velocityY >= 0 || penetrationFromTop <= penetrationFromBottom) {
      body.y = currentCollider.y - body.height;
      body.velocityY = 0;
      body.isGrounded = true;
      body.groundPlatformId = currentCollider.id ?? null;
      return "top";
    }
    body.y = currentColliderBottom;
    body.velocityY = 0;
    return "bottom";
  }
  return null;
}

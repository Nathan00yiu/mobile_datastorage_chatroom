import { CycleDetectedError, MaxDepthExceededError } from '../errors';
import type { Room, RoomDepth } from '../models/room';
import { isDescendantPath } from './materializedPath';

/** Validates that a new child room can be created under `parent` (max 3 levels). */
export function assertCanCreateChild(parent: Room | null): RoomDepth {
  if (!parent) return 1;
  if (parent.depth >= 3) {
    throw new MaxDepthExceededError(
      `Cannot create a sub-room inside "${parent.name}" because it is already at the maximum depth (Level 3).`,
    );
  }
  return (parent.depth + 1) as RoomDepth;
}

/** Computes the maximum relative depth below `rootRoom` (0 = leaf, 1 = has children, 2 = has grandchildren). */
export function getSubtreeHeight(rootRoom: Room, allActiveRooms: Room[]): number {
  let maxDelta = 0;
  for (const r of allActiveRooms) {
    if (isDescendantPath(r.path, rootRoom.path)) {
      const delta = r.depth - rootRoom.depth;
      if (delta > maxDelta) maxDelta = delta;
    }
  }
  return maxDelta;
}

/**
 * Validates moving `movingRoom` under `targetParent` (or root if `null`).
 * Returns the resulting depth for `movingRoom` or throws a DomainError.
 */
export function assertCanMoveRoom(
  movingRoom: Room,
  targetParent: Room | null,
  allActiveRooms: Room[],
): RoomDepth {
  if (targetParent) {
    if (targetParent.id === movingRoom.id || isDescendantPath(targetParent.path, movingRoom.path)) {
      throw new CycleDetectedError();
    }
  }

  const newDepth = targetParent ? targetParent.depth + 1 : 1;
  const subtreeHeight = getSubtreeHeight(movingRoom, allActiveRooms);

  if (newDepth + subtreeHeight > 3) {
    throw new MaxDepthExceededError(
      `Moving "${movingRoom.name}" here would exceed the 3-level room depth limit.`,
    );
  }

  return newDepth as RoomDepth;
}

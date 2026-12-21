import type { RoomDepth } from '../models/room';

/** Builds a materialized path for a room given its ID and optional parent path. */
export function buildRoomPath(roomId: string, parentPath: string | null): string {
  return parentPath ? `${parentPath}/${roomId}` : `/${roomId}`;
}

/** Returns true if `candidateDescendantPath` is strictly under `ancestorPath`. */
export function isDescendantPath(candidateDescendantPath: string, ancestorPath: string): boolean {
  return candidateDescendantPath.startsWith(`${ancestorPath}/`);
}

/** Computes the depth (1..3) from a materialized path. */
export function depthFromPath(path: string): RoomDepth {
  const segments = path.split('/').filter(Boolean).length;
  if (segments <= 1) return 1;
  if (segments === 2) return 2;
  return 3;
}

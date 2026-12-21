import type { Room } from '../models/room';

export interface RoomTreeNode {
  room: Room;
  children: RoomTreeNode[];
  descendantRoomCount: number;
}

/** Builds a sorted 3-level tree from a flat list of active rooms. */
export function buildRoomTree(rooms: Room[]): RoomTreeNode[] {
  const nodeMap = new Map<string, RoomTreeNode>();
  for (const room of rooms) {
    nodeMap.set(room.id, { room, children: [], descendantRoomCount: 0 });
  }

  const roots: RoomTreeNode[] = [];
  for (const room of rooms) {
    const node = nodeMap.get(room.id)!;
    if (room.parentId && nodeMap.has(room.parentId)) {
      nodeMap.get(room.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortAndCount = (nodes: RoomTreeNode[]): number => {
    nodes.sort((a, b) => {
      if (a.room.isPinned !== b.room.isPinned) return a.room.isPinned ? -1 : 1;
      if (a.room.sortOrder !== b.room.sortOrder) return a.room.sortOrder - b.room.sortOrder;
      return a.room.createdAt - b.room.createdAt;
    });

    let total = 0;
    for (const n of nodes) {
      const childTotal = sortAndCount(n.children);
      n.descendantRoomCount = childTotal;
      total += 1 + childTotal;
    }
    return total;
  };

  sortAndCount(roots);
  return roots;
}

/** Returns the breadcrumb trail from Level 1 down to `roomId`. */
export function getRoomBreadcrumbs(roomId: string, roomsById: Map<string, Room>): Room[] {
  const trail: Room[] = [];
  let current = roomsById.get(roomId);
  while (current) {
    trail.unshift(current);
    current = current.parentId ? roomsById.get(current.parentId) : undefined;
  }
  return trail;
}

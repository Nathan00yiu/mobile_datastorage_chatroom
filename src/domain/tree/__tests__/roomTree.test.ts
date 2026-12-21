import { describe, expect, it } from 'vitest';
import type { Room } from '@/domain/models/room';
import { buildRoomTree, getRoomBreadcrumbs } from '@/domain/tree/roomTree';

function makeRoom(
  id: string,
  parentId: string | null,
  depth: 1 | 2 | 3,
  path: string,
  isPinned = false,
): Room {
  return {
    id,
    parentId,
    depth,
    path,
    name: id,
    icon: '💬',
    description: '',
    sortOrder: 0,
    isPinned,
    isArchived: false,
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
  };
}

describe('roomTree', () => {
  it('builds a 3-level hierarchy, computes descendant counts, and resolves breadcrumbs', () => {
    const r1 = makeRoom('r1', null, 1, '/r1');
    const r2 = makeRoom('r2', 'r1', 2, '/r1/r2');
    const r3 = makeRoom('r3', 'r2', 3, '/r1/r2/r3');
    const pinned = makeRoom('pinned', null, 1, '/pinned', true);

    const tree = buildRoomTree([r1, r2, r3, pinned]);
    expect(tree.map((n) => n.room.id)).toEqual(['pinned', 'r1']);
    expect(tree[1]?.descendantRoomCount).toBe(2);
    expect(tree[1]?.children[0]?.descendantRoomCount).toBe(1);

    const byId = new Map([r1, r2, r3, pinned].map((r) => [r.id, r]));
    const crumbs = getRoomBreadcrumbs('r3', byId);
    expect(crumbs.map((c) => c.id)).toEqual(['r1', 'r2', 'r3']);
  });
});

/** A hall round the stage: a concrete floor, walls, steel frames and a roof. */
import { out } from '../frames';
import type { Kind, Solid } from '../kind';
import type { Spot } from '../types';
import { type HallSet, LEAF, RAIL, THICK, type Wall, type Way, isEnd, postsOf, rise, slidingDoor, wallsOf, waysOf } from './parts/shell';

/** A box in the frame of a wall, from `x` to `x + deep` out from its inner face; the room is where x is below 0. */
const onWall = ({ at }: Wall, part: string, [x, deep]: readonly [number, number], along: number, wide: number, high: number, z = 0): Solid =>
  ({ part, shape: 'box', at: { ...out(at, { x: x + deep / 2, y: along, yaw: 0 }), z }, size: [deep, wide, high], oneWay: true });

/** A wall in pieces: beside the ways through it, over them, and under those that begin over the floor. */
function pieces(set: HallSet, wall: Wall, ways: readonly Way[]): Solid[] {
  const reach = wall.length / 2 + (isEnd(wall.side) ? 0 : THICK), top = set.height + (isEnd(wall.side) ? rise(set, 0) : 0), solids: Solid[] = [];
  const piece = (a: number, b: number, z: number, to: number) => b > a && to > z && solids.push(onWall(wall, 'wall', [0, THICK], (a + b) / 2, b - a, to - z, z));
  let from = -reach;
  for (const { along, width, low, high } of ways.filter((w) => w.side === wall.side).sort((a, b) => a.along - b.along)) {
    const [a, b] = [Math.max(along - width / 2, from), Math.min(along + width / 2, reach)];
    piece(from, a, 0, top);
    piece(a, b, high, top);
    piece(a, b, 0, low);
    from = Math.max(from, b);
  }
  piece(from, reach, 0, top);
  return solids;
}

const ends = (half: number, turn: number): Spot[] => [1, -1].map((s) => ({ x: s * half * Math.cos(turn), y: s * half * Math.sin(turn), yaw: turn + (s < 0 ? Math.PI : 0) }));

export const hall: Kind<HallSet, undefined> = {
  id: 'hall',
  group: 'building',
  label: 'Hall',
  hint: 'A floor, walls and a roof round everything',
  single: true,
  wall: true,
  fields: {
    type: { type: 'choice', label: 'Type', options: [['workshop', 'Workshop'], ['warehouse', 'Warehouse'], ['hangar', 'Hangar']], start: 'workshop' },
    length: { type: 'number', label: 'Length', min: 6, max: 80, step: 0.5, start: 24, unit: 'm' },
    width: { type: 'number', label: 'Width', min: 5, max: 40, step: 0.5, start: 14, unit: 'm' },
    height: { type: 'number', label: 'Height of the walls', min: 3, max: 12, step: 0.25, start: 6, unit: 'm' },
    walls: { type: 'choice', label: 'Walls', options: [['all', 'All four'], ['back', 'Two, as on a film set']], start: 'all' },
    floor: { type: 'choice', label: 'Floor', options: [['concrete', 'Concrete'], ['grey', 'Painted grey'], ['green', 'Painted green']], start: 'concrete' },
    open: { type: 'switch', label: 'Hangar door open', when: ['type', 'hangar'], start: false },
  },
  solids({ set, gaps }) {
    const ways = waysOf(set, gaps), walls = wallsOf(set), of = (side: string) => walls.find((w) => w.side === side)!, { leaves, leaf, height } = slidingDoor(set);
    const posts = postsOf(set, ways).map((p) => onWall(of(p.side), 'post', [-p.deep, p.deep], p.along, p.wide, set.height));
    const doors = set.type === 'hangar' ? leaves.map((l) => onWall(of('back'), 'hangar door', [0.03 + l.rail * RAIL, LEAF], l.along, leaf, height)) : [];
    return [...walls.flatMap((w) => pieces(set, w, ways)), ...posts, ...doors];
  },
  grips: ({ set: { length, width } }) => [
    ...ends(length / 2, 0).map((at, i) => ({ field: 'length', per: 1, at, across: 1 - i })),
    ...ends(width / 2, Math.PI / 2).map((at, i) => ({ field: 'width', per: 1, at, across: 3 - i })),
  ],
};

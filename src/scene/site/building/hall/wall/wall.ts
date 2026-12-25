/** One wall of a hall: a solid lower part, sheet above it with its windows, and the posts that stand along it. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { type HallSet, THICK, type Wall, type Way, isEnd, postsOf, rise } from '../../../../../core/site/building/parts/shell';
import { out } from '../../../../../core/site/frames';
import { merged, moving } from '../../../shapes';
import { Faces, type Hole } from '../faces';
import { SKIN, ribbed, steelSkin } from '../made-of/skins';
import { girder } from '../made-of/steel';
import { PURLIN } from '../roof/frames';
import { drawExit, exitPlace, exitSide } from './exit';
import { type FlatWall, flatWall } from './flat';
import { FOOT, sawn, stub } from './foot';
import { BACK, faced, lined, upright } from './lining';
import { drawSlidingDoor } from './sliding-door';
import { LOWER, glaze, windowsOf } from './windows';

const LOWERS: Record<string, () => THREE.Material> = { workshop: SKIN.brick, warehouse: SKIN.precast, hangar: SKIN.precast };
const SHEETS: Record<string, () => THREE.Material> = { workshop: SKIN.panel, warehouse: () => ribbed('#e3e6e8', 0.25), hangar: () => ribbed('#d5dadd', 0.2) };

/** All of it but its foot, which goes to `foot`: that stays when the wall is cut away. */
export function drawWall(set: HallSet, wall: Wall, ways: readonly Way[], foot: THREE.Group): { full: THREE.Group; flat: FlatWall } {
  const full = new THREE.Group(), end = isEnd(wall.side), half = wall.length / 2, long = half + (end ? 0 : THICK), lower = LOWER[set.type];
  const top = (u: number) => set.height + (end ? rise(set, u) : 0), steps = set.type === 'hangar' ? 24 : 2;
  const bends = end ? Array.from({ length: steps + 1 }, (_, i) => -half + (wall.length * i) / steps) : [-long, long];
  const place = (x: number, along: number, z: number): Vec3 => {
    const p = out(wall.at, { x, y: along, yaw: 0 });
    return [p.x, p.y, z];
  };
  // Seen from the room, what is further along a wall is further left.
  const at = (x: number) => (u: number, v: number) => place(x, -u, v);
  const gaps: Hole[] = ways.filter((w) => w.side === wall.side).map((w) => ({ from: -w.along - w.width / 2, to: -w.along + w.width / 2, low: w.low, high: w.high }));
  const windows = windowsOf(set, wall.side).filter((w) => !gaps.some((g) => g.high > w.low && g.from < w.to && g.to > w.from));
  const faces = () => new Faces(set);

  const stone = faces(), sheet = faces(), cut = faces();
  faced(stone, sheet, at, bends, [FOOT, lower, set.height], gaps, windows, top);
  for (let i = 1; i < bends.length; i++) {
    const [a, b] = [bends[i - 1], bends[i]];
    cut.piece([at(BACK)(a, top(a)), at(BACK)(b, top(b)), at(THICK)(b, top(b)), at(THICK)(a, top(a))], [[a, 0], [b, 0], [b, 1], [a, 1]]);
  }
  // Where it ends beside a wall that is cut away.
  for (const s of [-1, 1]) {
    upright(cut, at, s * long, 0, FOOT, lower, s > 0);
    upright(cut, at, s * long, BACK, lower, top(long), s > 0);
  }
  for (const g of gaps) lined(stone, sheet, at, g, [FOOT, lower]);
  full.add(...[stone.mesh(LOWERS[set.type]()), sheet.mesh(SHEETS[set.type]()), cut.mesh(SKIN.cut())].map(moving));
  if (windows.length) {
    const panes = faces(), edge = faces();
    for (const w of windows) glaze(full, w, at, BACK, panes, edge);
    full.add(moving(panes.mesh(SKIN.sky())), moving(edge.mesh(SKIN.edge())));
  }

  let from = -long;
  for (const g of gaps.filter((h) => h.low < FOOT).sort((a, b) => a.from - b.from).concat({ from: long, to: long, low: 0, high: 0 })) {
    if (g.from > from) {
      const [x, y] = place(THICK / 2, -(from + g.from) / 2, 0);
      sawn(foot, [THICK, g.from - from, FOOT], SKIN.foot(), x, y, 0, wall.at.yaw);
    }
    from = Math.max(from, g.to);
  }
  const steel = steelSkin(set.type), [i, j] = place(-1, 0, 0), inward: Vec3 = [i - wall.at.x, j - wall.at.y, 0];
  for (const { along, wide, ...p } of postsOf(set, ways).filter((q) => q.side === wall.side)) {
    const deep = p.deep + BACK, x = BACK - deep / 2, high = top(along) - (end ? 0 : PURLIN), [px, py] = place(x, along, 0);
    girder(full, steel, [px, py, FOOT], [px, py, high], deep, wide, inward);
    stub(foot, steel, [px, py], deep, wide, wall.at.yaw);
  }
  if (set.type === 'hangar' && wall.side === 'back') drawSlidingDoor(full, foot, set, wall);
  const exit = wall.side === exitSide(set) ? exitPlace(set, wall, ways) : null;
  if (exit !== null) drawExit(full, wall, exit);
  return { full: merged(full), flat: flatWall(set, wall, at, [lower, top], gaps) };
}

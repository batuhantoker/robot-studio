/** One wall of a hall: a solid lower part, sheet above it with its windows, and the posts that stand along it. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type HallSet, THICK, type Wall, type Way, isEnd, postsOf, rise } from '../../../../core/site/building/shell';
import { out } from '../../../../core/site/frames';
import { merged, moving } from '../../shapes';
import { drawExit, exitPlace, exitSide } from './exit';
import { Faces, type Hole } from './faces';
import { type FlatWall, flatWall } from './flat-wall';
import { FOOT, sawn, stub } from './foot';
import { PURLIN } from './frames';
import { SKIN, ribbed, steelSkin } from './skins';
import { drawSlidingDoor } from './sliding-door';
import { girder } from './steel';
import { LOWER, glaze, windowsOf } from './windows';

/** How far the sheet stands back behind the lower part (m). */
const BACK = 0.1;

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

  const stone = faces().face(at(0), bends, [FOOT, lower], gaps), sheet = faces().face(at(BACK), bends, [lower, set.height], [...gaps, ...windows], top), cut = faces();
  stone.face((u, v) => place(v, -u, lower), bends, [0, BACK], gaps.filter((g) => g.low < lower && g.high > lower).map((g) => ({ ...g, low: -1, high: 1 })));
  for (let i = 1; i < bends.length; i++) {
    const [a, b] = [bends[i - 1], bends[i]];
    cut.piece([at(BACK)(a, top(a)), at(BACK)(b, top(b)), at(THICK)(b, top(b)), at(THICK)(a, top(a))], [[a, 0], [b, 0], [b, 1], [a, 1]]);
  }
  // Where it ends beside a wall that is cut away, and beside and over a way through it.
  const upright = (u: number, x: number, lo: number, hi: number, right: boolean, to = cut) => {
    const c = [at(x)(u, lo), at(THICK)(u, lo), at(THICK)(u, hi), at(x)(u, hi)];
    if (hi > lo) to.piece(right ? c : c.reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  for (const s of [-1, 1]) {
    upright(s * long, 0, FOOT, lower, s > 0);
    upright(s * long, BACK, lower, top(long), s > 0);
  }
  for (const { from, to, low, high } of gaps) {
    const level = (z: number, a: number, b: number) => {
      const x = z > lower ? BACK : 0;
      (x ? sheet : stone).piece([at(THICK)(a, z), at(THICK)(b, z), at(x)(b, z), at(x)(a, z)], [[a, 0], [b, 0], [b, 0.1], [a, 0.1]]);
    };
    for (const [u, right] of [[from, true], [to, false]] as const) {
      upright(u, 0, low, Math.min(lower, high), right, stone);
      upright(u, BACK, Math.max(low, lower), high, right, sheet);
    }
    level(high, from, to);
    if (low > 0) level(low, to, from);
  }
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
  return { full: merged(full), flat: flatWall(set, wall, at(THICK - 0.01), gaps) };
}

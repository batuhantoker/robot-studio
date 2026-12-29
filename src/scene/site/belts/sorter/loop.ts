/** Draws a loop sorter: the carriers that go round on their track, the ways in beside it, and the exits. */
import * as THREE from 'three';
import { ROLLS } from '../../../../core/site/belts/sorter/drop';
import { type SorterSet, along, planOf } from '../../../../core/site/belts/sorter/oval';
import type { SorterMemory } from '../../../../core/site/belts/sorter/round';
import { CABINET } from '../../../../core/site/belts/sorter/shape';
import type { Draw } from '../../drawing';
import { PAINT, paint } from '../../paints';
import { bar, block, many, merged } from '../../shapes';
import { drawExits } from './exits';
import { SLANT, drawWayIn } from './takes';
import { drawCarrier, drawTrack } from './track';

/** What runs it, in the middle of its first turn. */
function cabinet(g: THREE.Group, x: number): void {
  const [l, w, h] = CABINET.size;
  block(g, [l - 0.04, w - 0.04, 0.1], PAINT.trim(), x);
  block(g, [l, w, h - 0.13], PAINT.panel(), x, 0, 0.1);
  block(g, [l + 0.02, w + 0.02, 0.03], PAINT.trim(), x, 0, h - 0.03);
  // Doors on both sides.
  for (const f of [1, -1]) {
    const front = x + (f * l) / 2;
    block(g, [0.006, 0.008, h - 0.2], PAINT.trim(), front, 0, 0.14);
    for (const s of [1, -1]) block(g, [0.02, 0.02, 0.14], PAINT.plastic(), front + f * 0.008, s * 0.06, h * 0.5);
    block(g, [0.008, 0.3, 0.2], paint('#22303f', 0.2, 0.1), front + f * 0.002, (f * w) / 4, h * 0.66);
    for (let i = 0; i < 6; i++) block(g, [0.006, 0.34, 0.012], PAINT.trim(), front + f * 0.001, (-f * w) / 4, 0.3 + i * 0.03);
  }
  bar(g, 0.02, PAINT.trim(), [x, w / 2 - 0.12, h], [x, w / 2 - 0.12, h + 0.05], 12);
  bar(g, 0.026, PAINT.green(), [x, w / 2 - 0.12, h + 0.05], [x, w / 2 - 0.12, h + 0.12], 14);
}

export const drawSorter: Draw<SorterSet, SorterMemory> = (it) => {
  const group = new THREE.Group(), still = new THREE.Group(), plan = planOf(it), { height, pace } = it.set, { count, pitch, length, straight } = plan;
  drawTrack(still, plan, height);
  cabinet(still, CABINET.x - straight / 2);
  const ways = plan.ways.map(({ id, s }) => ({ id, runs: drawWayIn(still, plan, s, height) })), exits = drawExits(group, plan, height);
  group.add(merged(still));
  const { geometry, material } = drawCarrier(), carriers = many(group, count, geometry, material as THREE.Material, () => [0, 0, 0]), at = new THREE.Matrix4();
  // Wherever they are on the loop.
  carriers.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, height), length / 2);
  let was = NaN;
  const goRound = (gone: number) => {
    if (gone === was) return;
    was = gone;
    for (let k = 0; k < count; k++) {
      const { x, y, yaw } = along(plan, gone + k * pitch);
      carriers.setMatrixAt(k, at.makeRotationZ(yaw).setPosition(x, y, height));
    }
    carriers.instanceMatrix.needsUpdate = true;
  };
  goRound(0);
  return {
    group,
    pose(m) {
      const ran = m.exits.a1?.ran ?? 0;
      goRound(m.gone);
      exits(ran, plan.exits.map(({ id }) => !!m.exits[id]?.full));
      for (const { id, runs } of ways) {
        const { ran: first, sent } = m.ways[id] ?? { ran: 0, sent: 0 };
        runs.first(first);
        runs.second(sent);
        runs.strips((ran * pace) / ROLLS / Math.cos(SLANT));
      }
    },
  };
};

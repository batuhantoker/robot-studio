/** What a sealer does to the carton under its head while it does it: the tape grows along the seam and round both ends. */
import * as THREE from 'three';
import type { SealerMemory } from '../../../../core/site/machines/sealer';
import { SEAM, TAPE, TAPED } from '../../goods/carton';
import { Pieces, patch } from '../../goods/pieces';
import { paint } from '../../paints';
import { block } from '../../shapes';
import { RIDES, heightAt, swung } from './arms';
import { at } from './body';

/** `bed` is what the carton stands on. */
export function onCarton(parent: THREE.Object3D, bed: number): (m: Pick<SealerMemory, 'load' | 'head'>) => void {
  const all = new THREE.Group(), strip = new Pieces().box([1, TAPE.wide, 0.0008], TAPED).sheet('z', patch(1, 0.0015), SEAM, [0, 0, 0.0004]).mesh();
  // Both ends, above and below: each grows out of the edge.
  const tabs = [1, -1].flatMap((end) => [1, -1].map((up) => ({ end, up, o: block(all, [0.0008, TAPE.wide, TAPE.down], paint(TAPED, 0.82)) })));
  all.add(strip);
  parent.add(all);
  return ({ load, head }) => {
    all.visible = !!load?.begun;
    if (!load?.begun) return;
    const { back, front } = load, long = front - back, swing = swung(back, front);
    all.position.set(at((back + front) / 2), 0, bed);
    const reach = Math.min(TAPE.down, Math.max(0, -heightAt(swing))), leaves = back > RIDES, tail = leaves ? TAPE.down - reach : 0;
    const from = Math.max(back - tail, RIDES) - (back + front) / 2, laid = long / 2 - from;
    strip.visible = laid > 0.002;
    strip.scale.x = Math.max(laid, 1e-3);
    strip.position.set(from + laid / 2, 0, head);
    for (const { end, up: top, o } of tabs) {
      // In front it runs from below up to the roller, behind from the edge down to it.
      const high = end > 0 ? (leaves ? TAPE.down : swing > 0 ? TAPE.down - reach : 0) : leaves ? reach : 0, z = end > 0 ? -TAPE.down + high / 2 : -high / 2;
      o.visible = high > 0.001;
      o.scale.z = Math.max(high, 1e-3) / TAPE.down;
      o.position.set((end * (long + 0.0008)) / 2, 0, top > 0 ? head + z : -z);
    }
  };
}

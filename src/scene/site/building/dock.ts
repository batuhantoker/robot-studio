/** Draws a loading dock: its quick door, the plate that goods go out over, the cushions a lorry stands against, and the lorry. */
import * as THREE from 'three';
import { DOOR, type DockMemory, type DockSet, PLATE } from '../../../core/site/building/dock';
import { LORRY } from '../../../core/site/building/parts/lorry';
import { THICK } from '../../../core/site/building/parts/shell';
import type { Draw } from '../drawing';
import { PAINT, paint } from '../paints';
import { block, merged } from '../shapes';
import { drawDoorFrame, drawDoorLeaf } from './dock/door';
import { drawLorry } from './dock/lorry';
import { footPlate } from './hall/made-of/steel';
import { LAYER } from './parts/floor-layers';
import { type Corner, painted } from './parts/floor-paint';

const { wide, high, x: X, thick, roll } = DOOR;

/** Stripes on the floor along the edge of the plate, slanted, from one end of it to the other. */
function stripes(): Corner[][] {
  const x = X + thick - PLATE.deep - 0.12, half = wide / 2 - 0.15, each = 0.16;
  return Array.from({ length: Math.floor(half / each) }, (_, i): Corner[] => { const y = (2 * i + 0.5) * each - half; return [[x, y], [x + 0.1, y + 0.06], [x + 0.1, y + 0.06 + each], [x, y + each]]; });
}

/** What stands for the wall where there is none. */
function posts(g: THREE.Group): void {
  const x = THICK / 2;
  for (const s of [-1, 1]) {
    const y = s * (wide / 2 + 0.1);
    block(g, [THICK - 0.02, 0.2, high + roll], PAINT.frame(), x, y);
    footPlate(g, PAINT.frame(), THICK + 0.12, 0.32, x, y);
  }
  block(g, [0.05, wide, roll], PAINT.panel(), x, 0, high);
  block(g, [THICK - 0.02, wide + 0.4, 0.06], PAINT.frame(), x, 0, high + roll - 0.02);
}

export const drawDock: Draw<DockSet, DockMemory> = ({ set: { stands, look } }) => {
  const still = new THREE.Group(), leaf = drawDoorLeaf(), group = new THREE.Group().add(leaf.group), seeThrough = new THREE.Group().add(painted(stripes(), 'yellow', LAYER.lane));
  const [red, green] = drawDoorFrame(still), steel = paint('#7d858c', 0.45, 0.6), out = X + thick, cushion = PAINT.rubber(), gap = LORRY.off - THICK + 0.03;
  block(still, [PLATE.deep, wide - 0.3, 0.004], steel, out - PLATE.deep / 2);
  block(still, [LORRY.off + 0.32 - out, wide - 0.36, 0.008], steel, (LORRY.off + 0.32 + out) / 2);
  if (stands === 'free') posts(still);
  for (const s of [-1, 1]) block(still, [gap, 0.17, LORRY.high], cushion, THICK + gap / 2 - 0.01, s * (wide / 2 + 0.075));
  block(still, [gap, wide + 0.3, LORRY.high - high], cushion, THICK + gap / 2 - 0.01, 0, high);
  drawLorry(still, look);
  still.traverse((o) => void (o.castShadow = o.receiveShadow = true));
  group.add(merged(still), red, green);
  return {
    group, seeThrough,
    pose({ up }) {
      leaf.lift(up);
      [red.visible, green.visible] = [up < high, up >= high];
    },
  };
};

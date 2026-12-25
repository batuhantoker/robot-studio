/** Draws the carton sealer: slanting rollers up to a gate, two belts on edge that pull a carton through, and the head that tapes it. */
import * as THREE from 'three';
import type { SealerMemory, SealerSet } from '../../../core/site/machines/sealer';
import { APPLY, BASE, CUT, ENDS, GATE, LONG, RAISED, TAPE, halfOf } from '../../../core/site/machines/sealer/size';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { drum, merged } from '../shapes';
import { fused } from './cnc/fused';
import { slab } from './cnc/plates';
import { post, stackLight } from './cnc/stack-light';
import { placed, rolls } from './inline/rolls';
import { ARM, arm, swung } from './sealer/arms';
import { at, body, lampAt } from './sealer/body';
import { head, roll } from './sealer/head';
import { onCarton } from './sealer/on-carton';
import { sideBelts } from './sealer/side-belts';

const SLANT = 0.055, POST = 0.07;

/** Legs from the box down to the floor, on feet that can be screwed up and down. */
function legs(g: THREE.Group, half: number, low: number): void {
  const xs = [BASE.from + 0.05, BASE.to - 0.05].map(at), y = half - 0.045, frame = PAINT.frame();
  for (const x of xs) for (const s of [-1, 1]) {
    slab(g, [x - 0.025, x + 0.025], [s * y - 0.025, s * y + 0.025], [0.045, low + 0.01], frame, 0.004, 0.006);
    drum(g, 0.009, 0.04, PAINT.steel(), x, s * y, 0.01, 0.009, 12);
    drum(g, 0.034, 0.012, PAINT.rubber(), x, s * y, 0, 0.026);
  }
  if (low < 0.2) return;
  for (const x of xs) slab(g, [x - 0.015, x + 0.015], [-y, y], [low * 0.35, low * 0.35 + 0.04], frame, 0.003);
  for (const s of [-1, 1]) slab(g, [xs[0], xs[1]], [s * y - 0.015, s * y + 0.015], [low * 0.35, low * 0.35 + 0.04], frame, 0.003);
}

export const drawSealer: Draw<SealerSet, SealerMemory> = ({ set: { width, height } }) => {
  const group = new THREE.Group(), feet = new THREE.Group(), low = Math.max(BASE.least, height - BASE.deep), deep = height - low;
  const add = <T extends THREE.Object3D>(o: T, z = height): T => (group.add(o), o.position.setZ(o.position.z + z), o);
  legs(feet, halfOf(width), low);
  group.add(merged(feet));
  add(fused(`sealer body ${width} ${deep.toFixed(3)}`, (g) => {
    body(g, width, deep);
    post(g, ...lampAt(width), POST);
  }));
  const [lx, ly, lz] = lampAt(width), light = stackLight(lx, ly, lz + height, POST);
  group.add(...light.lamps);
  const before = rolls(group, placed(0, GATE, 0.056).map(at), width, height, SLANT), behind = rolls(group, placed(ENDS[1], LONG, 0.036).map(at), width, height);
  const gate = add(fused(`sealer gate ${halfOf(width)}`, (g) => slab(g, [at(GATE), at(GATE) + 0.003], [-halfOf(width) + 0.05, halfOf(width) - 0.05], [-0.06, 0], PAINT.alu(), 0.001)));

  const lifts = add(new THREE.Group()), tape = roll(), arms = [arm(), arm()], sides = sideBelts(add(new THREE.Group())), carton = onCarton(group, height);
  arms.forEach((o, i) => o.position.set(at([APPLY, CUT][i]), 0, ARM.up));
  lifts.add(head(width), tape, ...arms);
  return {
    group,
    pose(m) {
      before(m.ran[0]);
      sides(m.apart, m.ran[1]);
      behind(m.ran[2]);
      gate.position.z = height - 0.004 + m.gate * 0.056;
      lifts.position.z = height + m.head;
      tape.rotation.y = -m.used / TAPE.r;
      const swing = m.load && m.head < RAISED ? swung(m.load.back, m.load.front) : 0;
      arms.forEach((o, i) => (o.rotation.y = i ? swing : -swing));
      carton(m);
      light.show(m.moving && m.rides.length > 0 && !m.refused ? 0 : 1);
    },
  };
};

/** The car's panels: what each weighs, where it sits, how large it is, where a gripper with vacuum cups holds it, and what it is fixed to. */
import type { Vec3 } from '../../../math/linear/vec';
import type { Part, Place } from '../product';
import { outOf } from './body/cast';
import { above, behind, flank, nose, tail } from './body/path';
import { WHEEL, outside } from './body/surface';
import { isPane, pastGlue } from './joints/glue';

const on = (p: Vec3): Place => ({ p, n: outOf(p) });
const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
const right = (part: Part, label: string): Part => ({ ...part, label, at: flip(part.at), hold: { p: flip(part.hold.p), n: flip(part.hold.n) }, after: part.after.map((id) => id.replace('left', 'right')) });

/** What is hung on once the body is welded, and what of that has a window in it. */
const LATER = { after: ['welded'] }, DOOR = { steel: true, called: 'doors', whole: 0.81, ...LATER };
const wheel = (x: number, label: string): Part => ({
  label, mass: 17, size: [2 * WHEEL.r, WHEEL.wide, 2 * WHEEL.r], at: [x, WHEEL.y, WHEEL.z - WHEEL.r], hold: { p: [x, WHEEL.y + WHEEL.wide / 2, WHEEL.z], n: [0, 1, 0] }, by: 'bolts', ...LATER,
});

const side: Part = { label: 'Left side', mass: 42, steel: true, called: 'sides', size: [3.649, 0.417, 1.251], at: [-0.056, 0.669, 0], hold: { p: flank(0, 0.6), n: [0, 1, 0] }, after: ['floor'] };
const doorFront: Part = { label: 'Front left door', mass: 17, size: [1.021, 0.256, 1.077], at: [0.309, 0.731, 0.088], hold: on(flank(0.35, 0.45)), ...DOOR };
const doorRear: Part = { label: 'Rear left door', mass: 14, size: [1.11, 0.276, 1.086], at: [-0.688, 0.73, 0.088], hold: on(flank(-0.55, 0.45)), ...DOOR };
const windows: Part = { label: 'Left windows', mass: 9, size: [1.879, 0.399, 0.334], at: [-0.256, 0.831, 0.8], hold: on(flank(-0.19, 0.98)), after: ['welded', 'door-front-left', 'door-rear-left'] };
const front = wheel(WHEEL.front, 'Front left wheel'), rear = wheel(WHEEL.rear, 'Rear left wheel');

export const PANELS = {
  floor: { label: 'Car floor', mass: 120, steel: true, called: 'floor', size: [3.762, 1.719, 0.874], at: [-0.019, 0, 0], hold: { p: [0, 0, 0.17], n: [0, 0, 1] }, after: [] },
  'side-left': side,
  'side-right': right(side, 'Right side'),
  roof: { label: 'Roof', mass: 11, steel: true, size: [1.786, 1.098, 0.118], at: [-0.587, 0, 1.182], hold: on(above(-0.6, 0)), after: ['side-left', 'side-right'] },
  'door-front-left': doorFront,
  'door-front-right': right(doorFront, 'Front right door'),
  'door-rear-left': doorRear,
  'door-rear-right': right(doorRear, 'Rear right door'),
  bonnet: { label: 'Hood', mass: 13, steel: true, size: [1.037, 1.425, 0.255], at: [1.409, 0, 0.594], hold: on(above(1.42, 0)), ...LATER },
  tailgate: { label: 'Tailgate', mass: 14, steel: true, whole: 0.86, size: [0.523, 1.329, 0.741], at: [-1.721, 0, 0.492], hold: on(behind(0, 0.68)), ...LATER },
  windscreen: { label: 'Windshield', mass: 13, size: [0.817, 1.428, 0.427], at: [0.616, 0, 0.795], hold: on(above(0.62, 0)), by: 'glue', ...LATER },
  'window-rear': { label: 'Rear window', mass: 6, size: [0.322, 1.202, 0.272], at: [-1.724, 0, 0.866], hold: on(behind(0, 1)), by: 'glue', ...LATER },
  'windows-left': windows,
  'windows-right': right(windows, 'Right windows'),
  'bumper-front': { label: 'Front bumper with lamps', mass: 12, size: [0.461, 1.69, 0.573], at: [1.769, 0, 0.077], hold: on(nose(0, 0.42)), ...LATER },
  'bumper-rear': { label: 'Rear bumper with lamps', mass: 10, size: [0.355, 1.703, 0.633], at: [-1.826, 0, 0.089], hold: on(tail(0, 0.36)), ...LATER },
  'wheel-front-left': front,
  'wheel-front-right': right(front, 'Front right wheel'),
  'wheel-rear-left': rear,
  'wheel-rear-right': right(rear, 'Rear right wheel'),
} satisfies Record<string, Part>;

export type PanelId = keyof typeof PANELS;

/** So deep are panels at the most from their outside on in, and those of glass (m). */
const DEEP = 0.1, GLASS = 0.01;

/** Whether anything of a panel is so near to a place in its own frame. */
export function fills(what: string, [x, y, z]: Vec3, far: number): boolean {
  const { at, size, by }: Part = PANELS[what as PanelId];
  if (what === 'floor') return true;
  if (by === 'bolts') return Math.hypot(x, z - size[2] / 2) < size[0] / 2;
  const p: Vec3 = [x + at[0], y + at[1], z + at[2]], out = outside(p);
  if (isPane(what) && pastGlue(what, p) > far) return false;
  return out < far && out > -far - (what.startsWith('win') ? GLASS : DEEP);
}

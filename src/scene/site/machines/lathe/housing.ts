/** The lathe's housing as it is seen from outside: covers over the spindle at the left and over the turret at the right, the roof behind the door, and the door, which goes round the edge. */
import * as THREE from 'three';
import { DESK } from '../../../../core/site/machines/lathe';
import { LATHE, doorAt } from '../../../../core/site/machines/lathe/size';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';
import { type Leaf, door } from '../cnc/door';
import { outline, sheet, slab } from '../cnc/plates';
import { signs } from '../cnc/signs';
import { ROOM } from './inside';

const { front: F, back: B, base: [L], over: [END, FAR], sill, lintel, top, opening: [, RIGHT], roof, wall } = LATHE;
/** Along y: where the door's left end is when it is open, and the right end of the room inside. */
const PARKED = doorAt(1)[0], SIDE = ROOM[1];
/** The upper edge of the housing beside the door, and the dark joint it has on the base. */
const HIGH = 1.66, SEAM = 0.007, EDGE = 0.01;
/** What the door slides in front of. */
const BEHIND = F - LATHE.door.thick - 0.02;

type Span = readonly [from: number, to: number];

/** Quarter turns that hold a cover. */
const lock = (g: THREE.Group, x: number, y: number, z: number) => {
  bar(g, 0.0095, PAINT.steel(), [x, y, z], [x + 0.003, y, z], 18);
  slab(g, [x + 0.002, x + 0.0036], [y - 0.006, y + 0.006], [z - 0.0012, z + 0.0012], PAINT.rubber(), 0);
};

const slits = (g: THREE.Group, x: number, y: Span, z: number, n: number) => {
  for (let k = 0; k < n; k++) slab(g, [x - 0.002, x + 0.0016], y, [z + k * 0.02, z + k * 0.02 + 0.009], PAINT.rubber(), 0);
};

function overSpindle(g: THREE.Group): void {
  const hull = PAINT.panel(), dark = PAINT.rubber(), up = lintel - 0.007;
  slab(g, [B, F], [L, PARKED - 0.004], [sill + SEAM, up], hull, EDGE);
  slab(g, [B, BEHIND], [PARKED - 0.02, wall - 0.004], [sill + SEAM, up - 0.002], hull, 0.004);
  slab(g, [B + 0.004, F - 0.004], [L + 0.004, PARKED - 0.008], [sill - 0.001, sill + SEAM + 0.001], dark, 0);
  // Seen while the door is shut: the cover of the belt drive.
  const [y0, y1] = [PARKED + 0.05, wall - 0.075];
  slab(g, [BEHIND - 0.002, BEHIND + 0.006], [y0, y1], [sill + 0.07, up - 0.09], hull, 0.003);
  for (const y of [y0 + 0.03, y1 - 0.03]) for (const z of [sill + 0.1, up - 0.12]) lock(g, BEHIND + 0.006, y, z);
  slits(g, BEHIND + 0.006, [y0 + 0.12, y1 - 0.12], sill + 0.14, 7);
  signs(g, BEHIND + 0.006, y0 + 0.1, up - 0.2);
  // The cover over the end of the spindle sticks out over the base, its lower edge slants.
  sheet(g, 'x', outline([[END, 0.768], [L + 0.004, 0.67], [L + 0.004, up - 0.01], [END, up - 0.01]]), [0.202, 0.534], hull, 0.014);
  slab(g, [0.533, 0.5355], [L - 0.012, L - 0.009], [0.69, up - 0.03], dark, 0);
  for (const z of [0.9, up - 0.16]) lock(g, 0.534, L - 0.045, z);
  slits(g, 0.534, [END + 0.07, L - 0.09], 1.3, 8);
}

function overTurret(g: THREE.Group): void {
  const hull = PAINT.panel(), dark = PAINT.rubber(), face = (from: number) => outline([[from, sill + SEAM], [1.09, sill + SEAM], [1.09, 0.714], [1.164, 0.79], [1.164, HIGH], [from, HIGH]]);
  sheet(g, 'x', face(RIGHT + 0.004), [F - 0.045, F], hull, EDGE);
  sheet(g, 'x', face(SIDE), [0.1, F - 0.045], hull, 0.003);
  slab(g, [0.1, F - 0.005], [RIGHT + 0.008, 1.08], [sill - 0.001, sill + SEAM + 0.001], dark, 0);
  slab(g, [roof - 0.01, F - 0.045], [RIGHT + 0.004, SIDE + 0.016], [HIGH - 0.035, HIGH - 0.0005], hull, 0.002);
  // The seal the door closes against.
  slab(g, [F - 0.04, F - 0.006], [RIGHT, RIGHT + 0.006], [sill + 0.01, HIGH - 0.015], dark, 0.001);
  // Behind it the housing reaches further out, for the drive of the turret.
  slab(g, [B, 0.12], [SIDE, FAR], [sill + SEAM, 1.727], hull, 0.014);
  slab(g, [B + 0.006, 0.11], [SIDE, 1.08], [sill - 0.001, sill + SEAM + 0.001], dark, 0);
  for (let k = 0; k < 9; k++) slab(g, [-0.27, 0.0], [FAR - 0.002, FAR + 0.0016], [1.36 + k * 0.024, 1.371 + k * 0.024], dark, 0);
  for (const y of [RIGHT + 0.05, 1.12]) lock(g, F, y, sill + 0.12);
  // The beam that carries the panel.
  const y = DESK.y + 0.1;
  slab(g, [-0.1, F - 0.004], [y - 0.05, y + 0.05], [HIGH - 0.002, HIGH + 0.085], PAINT.trim(), 0.008);
}

function roofs(g: THREE.Group): void {
  const hull = PAINT.panel(), dark = PAINT.trim();
  slab(g, [B, 0.07], [L + 0.05, SIDE], [1.58, top - 0.01], hull, EDGE);
  slab(g, [0.066, roof], [L + 0.048, SIDE - 0.054], [lintel - 0.008, top], dark, 0.012);
  slab(g, [B, B + 0.03], [L + 0.05, SIDE], [sill + SEAM, 1.585], hull, 0.003);
  slab(g, [B + 0.006, B + 0.028], [L + 0.05, SIDE], [sill - 0.001, sill + SEAM + 0.001], PAINT.rubber(), 0);
  slab(g, [-0.24, -0.03], [-0.44, -0.165], [top - 0.012, 1.84], dark, 0.012);
  for (let k = 0; k < 5; k++) slab(g, [-0.031, -0.0285], [-0.41, -0.195], [1.79 + k * 0.009, 1.7945 + k * 0.009], PAINT.rubber(), 0);
  // Rails for the door: over the edge of the roof, and on the base.
  slab(g, [roof - 0.002, roof + 0.006], [PARKED, RIGHT], [1.6, 1.612], PAINT.steel(), 0.001);
  slab(g, [F - 0.034, F - 0.012], [PARKED, RIGHT + 0.004], [sill - 0.001, sill + 0.006], PAINT.steel(), 0.001);
}

export function housing(g: THREE.Group): void {
  overSpindle(g);
  overTurret(g);
  roofs(g);
}

/** The door along y about its middle. */
export function leaf(): Leaf {
  const [from, to] = doorAt(0), y = (to - from) / 2;
  return { x: F - LATHE.door.thick, thick: LATHE.door.thick, y: [-y, y], z: [sill + 0.008, 1.648], pane: [[-y + 0.07, y - 0.12], [0.88, 1.48]], handle: { y: y - 0.055, z: [0.96, 1.32] } };
}

/** Its front with the window, and its upper side, which opens the room from above. */
export function wrapped(g: THREE.Group): void {
  const l = leaf(), [from, to] = l.y, dark = PAINT.trim();
  door(g, l);
  slab(g, [roof + 0.008, l.x + 0.012], [from, to], [1.612, 1.648], dark, 0.006);
  for (const y of [from + 0.16, 0, to - 0.16]) slab(g, [roof + 0.06, l.x - 0.06], [y - 0.012, y + 0.012], [1.647, 1.653], dark, 0.002);
}

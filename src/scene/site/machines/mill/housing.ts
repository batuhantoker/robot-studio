/** The mill's housing as it is seen from outside: a tub on a dark base, walls with windows, the front with its opening, and a roof that is open over the table. */
import * as THREE from 'three';
import { DOOR, WALL, cutOf } from '../../../../core/site/machines/cnc/front';
import type { MillSize } from '../../../../core/site/machines/mill/size';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { windowGlass } from '../cnc/door';
import { frame, outline, rounded, sheet, slab } from '../cnc/plates';
import { signs } from '../cnc/signs';

/** The lower edge of the housing over its base, and how far its lower corners are cut. */
export const LOW = 0.42;
const CUT = 0.11, EDGE = 0.008, SEAM = 0.007;

/** A side window along x, and its heights. */
export const windowOf = ({ front, back, sill, top }: MillSize): [[number, number], [number, number]] => [[back + 0.2, front - 0.28], [sill + 0.09, top - 0.28]];

function walls(g: THREE.Group, s: MillSize): void {
  const w = s.width / 2, hull = PAINT.panel(), { front: f, back: b, sill, top } = s, [left, right] = cutOf(s), rise = LOW + 0.16;
  // The tub: bottom and sides in one, closed at both ends, its lower corners cut.
  const [oy, iy] = [w, w - WALL], ring: [number, number][] = [[-oy, sill], [-oy, rise], [CUT - oy, LOW], [oy - CUT, LOW], [oy, rise], [oy, sill], [iy, sill], [iy, rise + 0.02], [iy - CUT + 0.02, LOW + WALL], [CUT - iy - 0.02, LOW + WALL], [-iy, rise + 0.02], [-iy, sill]];
  sheet(g, 'x', outline(ring), [b, f - WALL], hull, 0.004);
  const end = outline(ring.slice(0, 6));
  sheet(g, 'x', end, [f - WALL, f], hull, EDGE);
  sheet(g, 'x', end, [b, b + WALL], hull, 0.004);
  const front = (y: [number, number]) => slab(g, [f - WALL, f], y, [sill + SEAM, top], hull, EDGE);
  front([-w, left]);
  front([right, w]);
  // A dark joint all round where the walls stand on the tub.
  for (const y of [[0.004 - w, left], [right, w - 0.004]] as const) slab(g, [f - WALL, f - 0.004], y, [sill - 0.001, sill + SEAM + 0.001], PAINT.rubber(), 0);
  for (const y of [[0.004 - w, WALL - w], [w - WALL, w - 0.004]] as const) slab(g, [b + 0.004, f - WALL], y, [sill - 0.001, sill + SEAM + 0.001], PAINT.rubber(), 0);
  slab(g, [f - 0.002, f + 0.0012], [-w + EDGE, w - EDGE], [sill - 0.085, sill - 0.073], PAINT.blue(), 0);
  signs(g, f, left - 0.075, 1.5);
  slab(g, [b, b + WALL - 0.002], [-w + WALL, w - WALL], [sill + 0.001, top - 0.031], hull, 0.002);
  const [wx, wz] = windowOf(s);
  for (const y of [[-w, WALL - w], [w - WALL, w]] as const) {
    const side = outline([[b, sill + SEAM], [f - WALL, sill + SEAM], [f - WALL, top], [b, top]]);
    side.holes.push(rounded(new THREE.Path(), wx, wz, 0.04));
    sheet(g, 'y', side, y, hull, 0.005);
    const out = y[0] < 0 ? [-w - 0.006, -w + 0.004] as const : [w - 0.004, w + 0.006] as const;
    frame(g, 'y', [wx[0] - 0.025, wx[1] + 0.025], [wz[0] - 0.025, wz[1] + 0.025], 0.04, out, PAINT.trim(), 0.055, 0.003);
  }
}

/** Panels over both sides, a rim round the opening between them, and the rail the doors hang from. */
function roof(g: THREE.Group, s: MillSize): void {
  const w = s.width / 2, { front: f, back: b, top, lintel, axis } = s, [left, right] = cutOf(s), gap = Math.max(s.opening / 2 + 0.04, 0.33);
  const hull = PAINT.panel(), dark = PAINT.trim(), rail = f - DOOR.behind - DOOR.thick - 0.03;
  for (const y of [[-w, axis - gap], [axis + gap, w]] as const) slab(g, [b, f - WALL], y, [top - 0.03, top + 0.004], hull, 0.004);
  slab(g, [rail, f + 0.004], [left + 0.0005, right - 0.0005], [lintel, top + 0.006], dark, 0.006);
  for (const y of [[-w + WALL, left], [right, w - WALL]] as const) slab(g, [rail, f - WALL - 0.001], y, [top - 0.05, top - 0.031], dark, 0.002);
  for (const y of [axis - gap, axis + gap]) slab(g, [b + 0.002, rail], [y - 0.012, y + 0.012], [top - 0.05, top + 0.014], dark, 0.003);
  slab(g, [b + 0.002, b + 0.03], [axis - gap, axis + gap], [top - 0.05, top + 0.014], dark, 0.003);
}

/** What the opening is lined with, so that the gap the door slides into is closed off. */
function jambs(g: THREE.Group, s: MillSize): void {
  const { front: f, sill, lintel } = s, [left, right] = cutOf(s), dark = PAINT.trim();
  for (const [y, side] of [[left, 1], [right, -1]] as const) slab(g, [f - WALL - 0.004, f + 0.004], [Math.min(y - side * 0.012, y + side * 0.014), Math.max(y - side * 0.012, y + side * 0.014)], [sill, lintel], dark, 0.003);
  // The gap the door slides into is dark, however far one looks into it.
  const w = s.width / 2 - WALL, back = f - DOOR.behind - DOOR.thick - 0.01;
  for (const [y, end] of [[left, -w], [right, w]] as const) {
    slab(g, [f - WALL - 0.004, f - WALL - 0.0005], [Math.min(y, end), Math.max(y, end)], [sill, lintel + 0.03], dark, 0);
    slab(g, [back, f - WALL], [Math.min(end, end * 0.99), Math.max(end, end * 0.99)], [sill, lintel + 0.03], dark, 0);
  }
  // The sill slopes inwards, so that coolant runs back.
  const x = f - DOOR.behind - DOOR.thick - 0.05;
  sheet(g, 'y', outline([[x, sill - 0.03], [f + 0.006, sill - 0.03], [f + 0.006, sill + 0.012], [f - 0.02, sill + 0.014], [x, sill + 0.002]]), [left, right], PAINT.alu(), 0.003);
  slab(g, [f - DOOR.behind - DOOR.thick, f - DOOR.behind], [left, right], [sill + 0.002, sill + 0.016], PAINT.steel(), 0.002);
}

/** The base the machine stands on, set back all round, with feet to level it and a drawer that takes the chips. */
function base(g: THREE.Group, s: MillSize): void {
  const w = s.width / 2 - CUT - 0.02, { front: f, rear, back: b, axis } = s, dark = PAINT.trim(), x = f - 0.09;
  slab(g, [b, x], [-w, w], [0.075, LOW + 0.01], dark, 0.012);
  slab(g, [rear + 0.045, b + 0.01], [axis - 0.415, axis + 0.415], [0.075, 0.3], dark, 0.012);
  for (const [i, j] of [[x - 0.1, w - 0.1], [x - 0.1, 0.1 - w], [b + 0.1, w - 0.1], [b + 0.1, 0.1 - w], [rear + 0.14, axis + 0.34], [rear + 0.14, axis - 0.34]]) {
    drum(g, 0.05, 0.014, PAINT.plastic(), i, j, 0, 0.042);
    drum(g, 0.014, 0.08, PAINT.steel(), i, j, 0.01);
    drum(g, 0.024, 0.016, PAINT.steel(), i, j, 0.045, 0.024, 6);
  }
  const d = 0.36, floor = 0.11, high = 0.36;
  slab(g, [x - 0.01, x + 0.05], [axis - d, axis + d], [floor, high], PAINT.frame(), 0.008);
  for (const y of [axis - 0.13, axis + 0.13]) bar(g, 0.007, PAINT.steel(), [x + 0.05, y, 0.265], [x + 0.085, y, 0.265], 10);
  bar(g, 0.009, PAINT.steel(), [x + 0.085, axis - 0.139, 0.265], [x + 0.085, axis + 0.139, 0.265], 12);
  for (const y of [axis - d - 0.02, axis + d + 0.02]) slab(g, [x, x + 0.03], [y - 0.014, y + 0.014], [0.2, 0.28], PAINT.steel(), 0.004);
}

export function housing(g: THREE.Group, s: MillSize): void {
  walls(g, s);
  roof(g, s);
  jambs(g, s);
  base(g, s);
}

/** The panes of the side windows. */
export function sidePanes(g: THREE.Group, s: MillSize): void {
  const [wx, wz] = windowOf(s), w = s.width / 2;
  for (const y of [-w + 0.004, w - 0.01]) sheet(g, 'y', rounded(new THREE.Shape(), [wx[0] - 0.01, wx[1] + 0.01], [wz[0] - 0.01, wz[1] + 0.01], 0.045), [y, y + 0.006], windowGlass(), 0);
}

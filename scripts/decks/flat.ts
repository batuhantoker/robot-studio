/** Flat places on a robot's top: level, borne from both sides, with nothing of the robot sticking up through or above them. */
import { type Cells, around, roominess, roomiest } from './rectangles';
import { CELL, type Surface } from './surface';

/** A rectangle in the robot's frame, x ahead and y to the left. */
export interface Area {
  x: [number, number];
  y: [number, number];
}

export interface Flat {
  /** Where an arm usually stands, and all of the free top around that. */
  spot: Area;
  whole: Area;
  /** World height, and the module that carries it. */
  z: number;
  module: string;
  /** A pair of rails: a foot could find nothing under it. */
  rails: boolean;
}

/** An arm's usual spot is ahead of `from`; how much unevenness is still flat (m). */
export interface Search {
  from?: number;
  flush?: number;
}

/** What still counts as flush (m): seams, screw heads, the lips of a rail. */
const FLUSH = 0.0025;
/** A foot spans a recess, or the gap between two rails, down to DEEP; anything deeper only where it is NARROW. */
const DEEP = 0.03;
const NARROW = 0.016;
/** The narrowest foot an arm of the library has, the PiPER's (m). */
const FOOT = 0.08;
/** Smaller patches at one height are no level to stand on (m²). */
const PATCH = 1e-3;
/** A higher level wins over the roomiest one from this share of its room on: what stands proud is what carries, as rails do. */
const PROUD = 0.8;
/** The rounded rim of a level face still bears (m). */
const RIM = 0.004;
/** This close to the robot's middle plane a place is centred on it (m). */
const CENTRED = 0.006;
/** A deck bears a foot on at least this share of its area. Rails do on a third at most, the most uneven of the others on two thirds. */
const CLOSED = 0.5;

const cells = (m: number) => Math.round(m / CELL);

/** Heights with a fair share of level top, the largest share first and no two of them flush with each other. */
function levels(s: Surface, rigid: boolean[]): number[] {
  const bins = new Map<number, { n: number; sum: number }>();
  for (let k = 0; k < s.top.length; k++) {
    if (!s.level[k] || !rigid[s.part[k]]) continue;
    const at = Math.round(s.top[k] * 1000), b = bins.get(at) ?? { n: 0, sum: 0 };
    b.n++;
    b.sum += s.top[k];
    bins.set(at, b);
  }
  const shares = [...bins.values()].filter((b) => b.n * CELL * CELL >= PATCH).sort((a, b) => b.n - a.n);
  return shares.map((b) => b.sum / b.n).filter((z, i, all) => all.slice(0, i).every((o) => Math.abs(o - z) > FLUSH));
}

/** 1 over holes a foot can't span: deeper than DEEP and wide both ways. */
function pits(s: Surface, z: number): Uint8Array {
  const deep = s.top.map((t) => (t < z - DEEP ? 1 : 0)), out = Uint8Array.from(deep);
  const along = (lines: number, length: number, at: (line: number, n: number) => number) => {
    for (let l = 0; l < lines; l++) {
      for (let n = 0, start = 0; n <= length; n++) {
        if (n < length && deep[at(l, n)]) continue;
        if (n - start <= cells(NARROW)) for (let k = start; k < n; k++) out[at(l, k)] = 0;
        start = n + 1;
      }
    }
  };
  along(s.nx, s.ny, (i, j) => i * s.ny + j);
  along(s.ny, s.nx, (j, i) => i * s.ny + j);
  return out;
}

/** 1 over what can bear a foot at height z: flush with it, level or the rim of something level, and fixed to the trunk. */
function bearers(s: Surface, rigid: boolean[], z: number, within: number): Uint8Array {
  const out = new Uint8Array(s.nx * s.ny), r = cells(RIM);
  const flush = (k: number) => rigid[s.part[k]] && Math.abs(s.top[k] - z) <= within;
  for (let i = r; i < s.nx - r; i++) {
    for (let j = r; j < s.ny - r; j++) {
      if (!s.level[i * s.ny + j] || !flush(i * s.ny + j)) continue;
      for (let a = i - r; a <= i + r; a++) for (let k = a * s.ny + j - r; k <= a * s.ny + j + r; k++) if (flush(k)) out[k] = 1;
    }
  }
  return out;
}

/** 1 where a foot at height z would be borne from its left and its right, with nothing in its way. */
function room(s: Surface, bearing: Uint8Array, z: number, { from, flush }: Required<Search>): Uint8Array {
  const out = new Uint8Array(s.nx * s.ny), pit = pits(s, z);
  for (let i = 0; i < s.nx; i++) {
    if (s.x0 + (i + 0.5) * CELL < from) continue;
    let first = -1, last = -1;
    for (let k = i * s.ny; k <= (i + 1) * s.ny; k++) {
      if (k === (i + 1) * s.ny || s.top[k] > z + flush || pit[k]) {
        if (first >= 0) out.fill(1, first, last + 1);
        first = -1;
      } else if (bearing[k]) {
        if (first < 0) first = k;
        last = k;
      }
    }
  }
  return out;
}

/** What a foot set down there rests on: the proudest tenth of what bears it, and how much of the area that is. */
function resting(s: Surface, bearing: Uint8Array, [i0, i1, j0, j1]: Cells): { z: number; part: number; share: number } {
  const under: number[] = [], parts = new Map<number, number>();
  for (let i = i0; i < i1; i++) {
    for (let k = i * s.ny + j0; k < i * s.ny + j1; k++) {
      if (!bearing[k]) continue;
      under.push(s.top[k]);
      parts.set(s.part[k], (parts.get(s.part[k]) ?? 0) + 1);
    }
  }
  under.sort((a, b) => a - b);
  return { z: under[Math.floor(0.9 * under.length)], part: [...parts].sort((a, b) => b[1] - a[1])[0][0], share: under.length / ((i1 - i0) * (j1 - j0)) };
}

function areaOf(s: Surface, [i0, i1, j0, j1]: Cells): Area {
  let y: Area['y'] = [s.y0 + j0 * CELL, s.y0 + j1 * CELL];
  const half = Math.min(-y[0], y[1]);
  if (Math.abs(y[0] + y[1]) / 2 < CENTRED) y = [-half, half];
  return { x: [s.x0 + i0 * CELL, s.x0 + i1 * CELL], y };
}

/** The roomiest free, level rectangle on the robot's top, or on the part of it that is ahead of `from`. */
export function flatOn(s: Surface, rigid: boolean[], { from = -Infinity, flush = FLUSH }: Search = {}): Flat | null {
  const found = levels(s, rigid).flatMap((level) => {
    const bearing = bearers(s, rigid, level, flush), at = roomiest(s, room(s, bearing, level, { from, flush }), cells(FOOT));
    return at ? [{ at, level, bearing, ...resting(s, bearing, at) }] : [];
  });
  const most = Math.max(...found.map((f) => roominess(f.at)));
  const best = found.filter((f) => roominess(f.at) >= PROUD * most).sort((a, b) => b.z - a.z)[0];
  if (!best) return null;
  const whole = around(s, room(s, best.bearing, best.level, { from: -Infinity, flush }), best.at);
  return {
    spot: areaOf(s, best.at), whole: areaOf(s, whole),
    z: best.z, module: s.modules[best.part], rails: resting(s, best.bearing, whole).share < CLOSED,
  };
}

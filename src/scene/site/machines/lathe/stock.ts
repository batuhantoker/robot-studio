/** What is still left of a bar over the finished part while the lathe turns it: rings that shrink where a tool has been. */
import type * as THREE from 'three';
import type { Program } from '../../../../core/site/machines/cnc/program';
import { DRILL, SHAFT, TOOLS } from '../../../../core/site/machines/lathe/turning';
import { CUT, RAW } from '../../goods/metal';
import { skin } from '../cnc/fused';

const { raw, high, top, foot, contour, groove, bore } = SHAFT, FINE = 2;
/** So thick a ring is inside the finished part, wherever that is hollow. */
const HIDDEN = bore.r + 0.0015, SMOOTH = contour[contour.length - 1][1];

/** A piece of it between two heights over the bar's underside. */
interface Ring {
  from: number;
  to: number;
  r: number;
}

/** What is left, from the jaws to the end, once the program has come this far, and how deep the bore is. */
export function leftAt({ from, lines }: Program, line: number): { rings: Ring[]; floor: number } {
  let rings: Ring[] = [{ from: foot, to: high, r: raw }], floor: number = high;
  const limit = (a: number, b: number, r: number) => {
    rings = rings.flatMap((o) => {
      const [from, to] = [Math.max(o.from, a), Math.min(o.to, b)];
      if (to <= from || o.r <= r) return [o];
      return [{ ...o, to: from }, { from, to, r }, { ...o, from: to }].filter((p) => p.to - p.from > 1e-9 && p.r > 1e-5);
    });
  };
  for (let i = 0; i < Math.min(line, lines.length); i++) {
    const { how, tool, to } = lines[i], was = i ? lines[i - 1].to : from, share = Math.min(1, line - i), { out, ahead } = TOOLS[tool];
    if (how !== 'cut') continue;
    const [r0, r] = [was[0], was[0] + (to[0] - was[0]) * share].map((v) => v - out), z = was[2] + (to[2] - was[2]) * share - ahead;
    if (tool === DRILL) floor = Math.min(floor, z);
    else if (tool === FINE) {
      // The groove is still to come, so what fills it stays.
      limit(groove.from, groove.to, Math.max(SMOOTH, z > groove.from ? raw : 0));
      if (z < groove.to) limit(Math.max(z, groove.from), groove.to, SMOOTH);
      limit(Math.max(z, groove.to), high, HIDDEN);
      if (z < groove.from) limit(z, groove.from, HIDDEN);
    } else if (tool > FINE) limit(z, z + TOOLS[3].wide, r < groove.r + 1e-5 ? HIDDEN : r);
    else if (to[2] <= was[2] + 1e-9) limit(z, high, Math.max(0, Math.min(r0, r)));
  }
  return { rings, floor: floor < top ? floor : high };
}

const SIDES = 64, LOOP = SIDES + 1, MOST = 18, round = Array.from({ length: LOOP }, (_, k) => [Math.cos((k * 2 * Math.PI) / SIDES), Math.sin((k * 2 * Math.PI) / SIDES)]);

/** Loops in pairs: for every ring its wall and the step at its upper end, and one more pair for the bottom of the bore. */
function shape(): { index: number[]; normals: number[] } {
  const index: number[] = [], normals: number[] = [];
  for (let pair = 0; pair < 2 * MOST + 1; pair++) {
    for (let k = 0; k < 2 * LOOP; k++) normals.push(...(pair % 2 || pair === 2 * MOST ? [0, 0, 1] : [...round[k % LOOP], 0]));
    for (let k = 0; k < SIDES; k++) {
      const a = 2 * pair * LOOP + k, b = a + LOOP;
      index.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  return { index, normals };
}

export interface Stock {
  mesh: THREE.Mesh;
  /** Turn it as far as the program has come. */
  cut(line: number): void;
}

/** The middle of the bar's underside is the origin, and z its axis. */
export function stock(program: Program): Stock {
  const { index, normals } = shape(), { mesh, place, normal, paint, changed } = skin((4 * MOST + 2) * LOOP, index, normals, true);
  const drawn: string[] = [];
  let come = NaN;
  const loop = (n: number, r: number, z: number, m: THREE.MeshStandardMaterial, up?: number) => {
    round.forEach(([c, s], k) => {
      place.setXYZ(n * LOOP + k, c * r, s * r, z);
      paint(n * LOOP + k, m);
      if (up) normal.setZ(n * LOOP + k, up);
    });
  };
  return {
    mesh,
    cut(line) {
      if (line === come) return;
      const { rings, floor } = leftAt(program, line), hole = floor < high ? bore.r : 0;
      /** Most rings are as they were a moment ago. */
      const fresh = (i: number, as: string) => drawn[i] !== as && ((drawn[i] = as), true);
      for (let i = 0; i < MOST; i++) {
        const { from, to, r } = rings[i] ?? { from: foot, to: foot, r: 0 }, next = r && (rings[i + 1]?.r ?? hole);
        if (!fresh(i, `${from} ${to} ${r} ${next}`)) continue;
        const m = r === raw ? RAW() : CUT(), face = to === high ? RAW() : CUT(), up = r >= next ? 1 : -1;
        loop(4 * i, r, from, m);
        loop(4 * i + 1, r, to, m);
        loop(4 * i + 2, r, to, face, up);
        loop(4 * i + 3, next, to, face, up);
      }
      if (fresh(MOST, `${floor}`)) for (const k of [0, 1]) loop(4 * MOST + k, k ? 0 : hole, hole ? floor : foot, CUT());
      come = line;
      changed();
    },
  };
}

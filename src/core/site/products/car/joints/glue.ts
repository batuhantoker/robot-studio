/** The lines of glue that windscreen and rear window are fixed with: once round, on the inner face of the glass. */
import { type Vec3, add, cross, dot, norm, normalize, scale, sub } from '../../../../math/linear/vec';
import type { Good } from '../../../goods';
import { onto, outOf } from '../body/cast';
import { type Path, piece } from '../body/path';
import { ACROSS, WINDOWS } from '../lines/across';
import { LINES } from '../lines/side';
import { BEAD, PANE } from './flanges';

/** A place on a bead, in the car's frame with the pane in its place: out of the inner face of the glass, which is where the nozzle is, and the way the bead goes. */
export interface Dab {
  p: Vec3;
  n: Vec3;
  way: Vec3;
}

const mirrored = (path: Path): Path => path.map((s) => (t: number): Vec3 => { const [x, y, z] = s(t); return [x, -y, z]; });
const back = (path: Path): Path => path.map((s) => piece(s, 1, 0)).reverse();
const between = (a: Vec3, b: Vec3, t: number): Vec3 => add(scale(a, 1 - t), scale(b, t));

/** Round inside an outline, so far from it everywhere, with its corners cut off and rounded; `many` places in equal steps. */
function inside(outline: Path, far: number, deep: number, many: number): Dab[] {
  const edge = outline.flatMap((s) => Array.from({ length: 40 }, (_, i) => s(i / 40))), n = edge.length, middle = scale(edge.reduce(add), 1 / n);
  let line = edge.map((p, i): Vec3 => {
    const side = normalize(cross(sub(edge[(i + 1) % n], edge[(i + n - 1) % n]), outOf(p)));
    return add(p, scale(side, dot(side, sub(middle, p)) < 0 ? -far : far));
  }).filter((p) => edge.every((q) => norm(sub(p, q)) > far * 0.985));
  for (let k = 0; k < 4; k++) line = line.flatMap((p, i) => { const q = line[(i + 1) % line.length]; return [between(p, q, 0.25), between(p, q, 0.75)]; });
  // Rounding the corners moved its first place on; back to the car's middle.
  let k = line.length - 1;
  while (line[k][1] >= 0) k--;
  const last = line[k], first = line[(k + 1) % line.length];
  line = [between(last, first, last[1] / (last[1] - first[1])), ...line.slice(k + 1), ...line.slice(0, k + 1)];
  const way = [0];
  for (let i = 1; i <= line.length; i++) way.push(way[i - 1] + norm(sub(line[i % line.length], line[i - 1])));
  const at = (s: number): Vec3 => {
    let i = 1;
    while (i < line.length && way[i] < s) i++;
    const p = onto(between(line[i - 1], line[i % line.length], (s - way[i - 1]) / (way[i] - way[i - 1])));
    return add(p, scale(outOf(p), -deep));
  };
  const places = Array.from({ length: many }, (_, i) => at((way.at(-1)! * i) / many));
  return places.map((p, i) => ({ p, n: scale(outOf(p), -1), way: normalize(sub(places[(i + 1) % many], places[(i + many - 1) % many])) }));
}

export type Pane = 'windscreen' | 'window-rear';
export const isPane = (what: string): what is Pane => what === 'windscreen' || what === 'window-rear';

/** So much of its glue is on a pane by now, as a share. */
export function lays(pane: Good, share: number): void {
  if (isGlued(pane)) return;
  if (share < 1) pane.begun = { glue: Math.max(pane.begun?.glue ?? 0, share) };
  else [pane.done, pane.begun] = [[...pane.done, 'glued'], undefined];
}

export const isGlued = ({ done }: Pick<Good, 'done'>): boolean => done.includes('glued');

const screen = [LINES.screen], side = [WINDOWS.back.side], deep = PANE.deep + PANE.thick;
const led = (): Record<Pane, readonly Dab[]> => ({
  windscreen: inside([piece(ACROSS.foot, 0.5, 0), ...screen, ACROSS.header, ...back(mirrored(screen)), piece(ACROSS.foot, 1, 0.5)], BEAD.in, deep, 120),
  'window-rear': inside([piece(WINDOWS.back.under, 0.5, 0), ...side, WINDOWS.back.over, ...back(mirrored(side)), piece(WINDOWS.back.under, 1, 0.5)], BEAD.in, deep, 90),
});

let beads: ReturnType<typeof led> | null = null;

/** Each begins and ends in the middle of the lower edge; the first place comes after the last one again. Worked out when they are first asked for, as that takes a moment. */
export const glueLines = (): Record<Pane, readonly Dab[]> => (beads ??= led());

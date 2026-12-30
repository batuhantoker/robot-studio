/** A panel as bars that lie on its sheet: the room of its box that it really takes up, however it is bent. */
import type { Vec3 } from '../../math/linear/vec';
import { outside } from './car/body/surface';
import { PANELS, type PanelId, isWheel } from './car/panels';

/** In the panel's own frame, with round ends, and half as thick as that (m). */
interface Rod {
  from: Vec3;
  to: Vec3;
  wide: number;
}

/** One that has all the others in it. */
export interface Bars {
  one: Rod;
  all: readonly Rod[];
}

/** Its box is cut into pieces of about that size, and so much of the round end of a bar is past the last of them, as a share. */
const PIECE = 0.15, PAST = 0.4;
/** So deep are panels at the most from their outside on in, and those of glass (m). */
const DEEP = 0.1, GLASS = 0.01;

const known = new Map<PanelId, Bars>();

/** Whether anything of a panel is in a piece of its box: so far around the middle of that. */
function isIn(what: PanelId, [x, y, z]: Vec3, far: number): boolean {
  const { at, size } = PANELS[what];
  if (what === 'floor') return true;
  if (isWheel(what)) return Math.hypot(x, z - size[2] / 2) < size[0] / 2;
  const out = outside([x + at[0], y + at[1], z + at[2]]);
  return out < far && out > -far - (what.startsWith('win') ? GLASS : DEEP);
}

function cut(what: PanelId): Bars {
  const { size } = PANELS[what], [long, one, two] = [0, 1, 2].sort((a, b) => size[b] - size[a]), n = size.map((s) => Math.max(1, Math.round(s / PIECE))), step = size.map((s, k) => s / n[k]);
  const wide = Math.hypot(step[one], step[two]) / 2, end = Math.max(step[long] / 2 - (1 - PAST) * wide, 0), all: Rod[] = [];
  const middle = (...ijk: [number, number, number]): Vec3 => {
    const p: Vec3 = [0, 0, 0];
    [long, one, two].forEach((k, i) => (p[k] = (ijk[i] + 0.5) * step[k] - (k < 2 ? size[k] / 2 : 0)));
    return p;
  };
  for (let j = 0; j < n[one]; j++) for (let k = 0; k < n[two]; k++) for (let i = 0; i < n[long]; i++) {
    const first = i;
    while (i < n[long] && isIn(what, middle(i, j, k), Math.hypot(...step) / 2)) i++;
    if (i === first) continue;
    const from = middle(first, j, k), to = middle(i - 1, j, k);
    from[long] -= end;
    to[long] += end;
    all.push({ from, to, wide });
  }
  const mid: Vec3 = [0, 0, size[2] / 2], ends = all.flatMap(({ from, to }) => [from, to]), off = (p: Vec3) => p.map((v, k) => (k === long ? 0 : v - mid[k])), half = Math.max(...ends.map((p) => Math.abs(p[long] - mid[long])));
  const [from, to] = [-1, 1].map((s) => mid.map((v, k) => (k === long ? v + s * half : v)) as Vec3);
  return { one: { from, to, wide: wide + Math.max(...ends.map((p) => Math.hypot(...off(p)))) }, all };
}

export function barsOf(what: PanelId): Bars {
  const was = known.get(what) ?? cut(what);
  known.set(what, was);
  return was;
}

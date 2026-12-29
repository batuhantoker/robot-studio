/** A little plan of a stage, seen from above and drawn from its solids: the markup of an SVG. */
import { out } from '../../../core/site/frames';
import type { Solid } from '../../../core/site/kind';
import { type Placed, layout, onFoot } from '../../../core/site/layout';
import { covers } from '../../../core/site/solids';
import type { Site, Spot } from '../../../core/site/types';

/** Air round it, and the most a metre gets, so that a lone bollard doesn't fill it (px). */
const AIR = 5, MOST = 14;
/** What hangs higher in a wall, as over a gate, isn't seen as standing there (m). */
const LOW = 0.3;

interface Ink {
  fill: string;
  /** Drawn round it too, where it is too thin to be seen (px). */
  line?: string;
  wide?: number;
  /** Only its two long sides are there. */
  sides?: true;
}

const FLOOR: Ink = { fill: '#fff' }, WALL: Ink = { fill: '#9aa4af', line: '#9aa4af', wide: 1.1 }, LANE: Ink = { fill: 'none', line: '#f3b73b', wide: 1, sides: true };
const AREA: Ink = { fill: 'none', line: '#f3b73b', wide: 1 }, GUARD: Ink = { fill: '#d2941d', line: '#d2941d', wide: 0.9 };
const STORE: Ink = { fill: '#dcb27e' }, TABLE: Ink = { fill: '#c9d1da' }, LINE: Ink = { fill: '#3b444e' }, MACHINE: Ink = { fill: '#8d97a3' }, TRUCK: Ink = { fill: '#e07b2c' };
/** From the floor up. */
const LAYERS: readonly Ink[] = [FLOOR, AREA, LANE, WALL, GUARD, STORE, TABLE, LINE, MACHINE, TRUCK];
const PERSON = { fill: '#1689be', r: 1.6 }, ROBOT = { fill: '#d6182b', r: 2.4 };

/** Of the kinds that don't look like the rest of their group. */
const OWN: Record<string, Ink> = { bench: TABLE, area: AREA, lane: LANE, fence: GUARD, rail: GUARD, curtain: GUARD, bollard: GUARD, truck: TRUCK };

const inkOf = ({ kind: { id, group }, ports }: Placed): Ink =>
  OWN[id] ?? (group === 'building' ? WALL : group === 'storage' ? STORE : group === 'belts' && ports.length > 1 ? LINE : MACHINE);

type Corner = readonly [x: number, y: number];

const cornersOf = ({ at, size: [l, w] }: Pick<Solid, 'at' | 'size'>): Corner[] =>
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => out(at, { x: (i * l) / 2, y: (j * w) / 2, yaw: 0 })).map(({ x, y }) => [x, y]);

/** What is seen of it from above: not the legs under a top, nor the lorry outside, and a door as the gap it is. */
function seen({ kind, solids }: Placed): Solid[] {
  const there = kind.group === 'building' ? solids.filter((s) => s.at.z < LOW && !s.moves && !s.beyond) : [...solids], kept: Solid[] = [];
  for (const s of there.sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1])) if (!kept.some((o) => cornersOf(s).every(([x, y]) => covers(o, x, y, 0.01)))) kept.push(s);
  return kept;
}

/** `wide` and `high` are the pixels it is shown in. */
export function planOf(site: Site, wide = 76, high = 52): string {
  const shapes = new Map<Ink, Solid[]>(LAYERS.map((ink) => [ink, []])), dots: [Spot, typeof ROBOT][] = [];
  for (const thing of layout(site).items.values()) {
    const { item: { at }, kind, it: { set } } = thing;
    if (onFoot(thing)) dots.push([at, PERSON]);
    else shapes.get(inkOf(thing))!.push(...seen(thing));
    if (kind.id === 'hall') shapes.get(FLOOR)!.push({ part: 'floor', shape: 'box', at: { ...at, z: 0 }, size: [Number(set.length), Number(set.width), 0] });
  }
  dots.push(...(site.robots ?? []).map(({ at }): [Spot, typeof ROBOT] => [at, ROBOT]));

  const all = [...[...shapes.values()].flat().flatMap(cornersOf), ...dots.map(([{ x, y }]): Corner => [x, y])];
  const [left, right, low, top] = [0, 1].flatMap((i) => [Math.min(...all.map((p) => p[i])), Math.max(...all.map((p) => p[i]))]);
  const k = Math.min((wide - 2 * AIR) / (right - left), (high - 2 * AIR) / (top - low), MOST), px = (v: number) => String(+v.toFixed(1));
  const X = (x: number) => px(wide / 2 + (x - (left + right) / 2) * k), Y = (y: number) => px(high / 2 - (y - (low + top) / 2) * k);
  const outline = (s: Solid, sides?: true): string => {
    const r = px((s.size[0] / 2) * k), [a, b, c, d] = cornersOf(s).map(([x, y]) => `${X(x)} ${Y(y)}`);
    if (s.shape === 'drum') return `M${X(s.at.x - s.size[0] / 2)} ${Y(s.at.y)}a${r} ${r} 0 1 0 ${px(s.size[0] * k)} 0a${r} ${r} 0 1 0 ${px(-s.size[0] * k)} 0z`;
    return sides ? `M${a}L${b}M${c}L${d}` : `M${a}L${b}L${c}L${d}z`;
  };
  const paths = [...shapes].filter(([, s]) => s.length).map(([{ fill, line, wide: w, sides }, s]) => `<path d="${s.map((one) => outline(one, sides)).join('')}" fill="${fill}"${line ? ` stroke="${line}" stroke-width="${w}"` : ''}/>`);
  return `<svg class="site-plan" viewBox="0 0 ${wide} ${high}" aria-hidden="true">${paths.join('')}${dots.map(([{ x, y }, { fill, r }]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="${r}" fill="${fill}"/>`).join('')}</svg>`;
}

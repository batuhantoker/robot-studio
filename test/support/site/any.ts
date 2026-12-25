/** Stages at random, as someone might have built them: lines with bends, slopes and branches, rings, a hall, fences and loose things, and robots. */
import { differing } from '@/core/site/edit/change';
import { out, upon } from '@/core/site/frames';
import { kindOf } from '@/core/site/kinds';
import type { Standing } from '@/core/site/solids';
import type { Item, Path, Settings, Site, Spot } from '@/core/site/types';
import { item, joined, portsOf } from './made';

export type Rand = () => number;
export const some = <T>(rand: Rand, all: readonly T[]): T => all[Math.floor(rand() * all.length)];
export const steps = (rand: Rand, from: number, to: number, step: number): number => Math.round((from + Math.round((rand() * (to - from)) / step) * step) * 100) / 100;

/** On the grid, mostly by quarter turns, now and then by any. */
export function anySpot(rand: Rand, far = 12): Spot {
  const [x, y] = [steps(rand, -far, far, 0.1), steps(rand, -far, far, 0.1)], kind = rand();
  return { x, y, yaw: kind < 0.6 ? some(rand, [-1, 0, 1, 2]) * (Math.PI / 2) : kind < 0.85 ? Math.floor(rand() * 24 - 11) * (Math.PI / 12) : (rand() - 0.5) * 6 };
}

interface Free {
  at: Spot;
  z: number;
}

const ROUND: Path = [[-2, -1.5], [-2, 1.5], [2, 1.5], [2, -1.5], [-2, -1.5]];
const LOOSE = ['bench', 'bench', 'column', 'area', 'lane', 'fence', 'rail', 'curtain', 'sign', 'gate', 'bollard'];

function builder(rand: Rand) {
  const items: Item[] = [], many: Record<string, number> = {};
  const id = (kind: string): string => `${kind}-${(many[kind] = (many[kind] ?? 0) + 1)}`;

  /** A piece that goes on from a free end, at its height, and the ends that are free then. */
  const goOn = (kind: string, { at, z }: Free): Free[] => {
    const set: Record<string, string | number> = { height: z };
    if (kind === 'belt') set.length = steps(rand, 0.5, 4, 0.1);
    if (['curve', 'merge', 'split'].includes(kind)) set.side = some(rand, ['left', 'right']);
    if (kind === 'curve') Object.assign(set, { angle: some(rand, ['30', '45', '60', '90', '180']), radius: steps(rand, 0.4, 1.5, 0.05) });
    if (kind === 'slope') set.rise = some(rand, [-0.35, -0.2, 0.15, 0.3].filter((r) => z + r >= 0.3 && z + r <= 1.2));
    items.push(joined(id(kind), set, 'in', at));
    return portsOf(items.at(-1)!).filter((p) => p.way === 'out').map((p) => ({ at: p.at, z: Math.round(p.at.z * 1000) / 1000 }));
  };

  return {
    items, id,
    line(from: Spot, length: number): void {
      let free: Free[] = [{ at: from, z: steps(rand, 0.5, 1, 0.05) }];
      if (rand() < 0.4) free = goOnFrom(from, free[0].z);
      for (let i = 0; i < length && free.length; i++) free = [...free.slice(1), ...goOn(some(rand, ['belt', 'belt', 'belt', 'curve', 'curve', 'slope', 'merge', 'split']), free[0])];
      if (free.length && rand() < 0.4) goOn('outfeed', free[0]);
    },
    /** Straight pieces and four bends that lead back to the first one. */
    ring(from: Spot): void {
      const [a, b] = [steps(rand, 1, 4, 0.1), steps(rand, 1, 4, 0.1)];
      let at = from;
      for (const [kind, set] of [a, b, a, b].flatMap((length): [string, Settings][] => [['belt', { length }], ['curve', {}]])) {
        items.push(joined(id(kind), set, 'in', at));
        at = portsOf(items.at(-1)!).find((p) => p.way === 'out')!.at;
      }
    },
    loose(): void {
      const kind = some(rand, LOOSE), { x, y, yaw } = anySpot(rand);
      items.push(item(id(kind), x, y, yaw, kind === 'sign' && rand() < 0.5 ? { on: 'wall' } : {}, kind === 'fence' && rand() < 0.5 ? ROUND : undefined));
    },
  };

  function goOnFrom({ x, y, yaw }: Spot, height: number): Free[] {
    items.push(item(id('infeed'), x, y, yaw, { height }));
    return portsOf(items.at(-1)!).map((p) => ({ at: p.at, z: height }));
  }
}

export const KEYS = ['a', 'b', 'c', 'd'] as const;

export function anySite(rand: Rand, things = 3 + Math.floor(rand() * 8)): Site {
  const { items, id, line, ring, loose } = builder(rand);
  if (rand() < 0.4) items.push(item(id('hall'), 0, 0, some(rand, [0, Math.PI / 2]), { length: steps(rand, 12, 40, 0.5), width: steps(rand, 8, 24, 0.5) }));
  for (let i = 0; i < things; i++) {
    const kind = rand();
    if (kind < 0.45) line(anySpot(rand), 1 + Math.floor(rand() * 7));
    else if (kind < 0.55) ring(anySpot(rand));
    else loose();
  }
  const robots = KEYS.slice(0, Math.floor(rand() * 5)).map((key) => ({ key, entry: 'cad:ur5e', at: anySpot(rand) }));
  return { id: 's', name: 'Test', items: items.map((i) => ({ ...i, set: differing(kindOf(i.kind)!, i.set) })), ...(robots.length && { robots }) };
}

/** Its robots as they stand, each on a foot of its own. */
export const standing = ({ robots = [] }: Site): Map<string, Standing> =>
  new Map(robots.map(({ key, at }) => [key, { at, solids: [{ part: 'foot', shape: 'box', at: out(at, upon(0)), size: [0.6, 0.5, 0.5] }] }]));

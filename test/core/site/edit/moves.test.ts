import { expect, it, vi } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { joined } from '@/core/site/edit/lines/joined';
import { partner } from '@/core/site/edit/lines/level';
import { cornerAdded, cornerGone, cornerTo } from '@/core/site/edit/moves/corners';
import { dragged, nudged } from '@/core/site/edit/moves/drag';
import { handles, pulled } from '@/core/site/edit/moves/grow';
import { mayTurn, turned } from '@/core/site/edit/moves/turn';
import { out, turned as turn } from '@/core/site/frames';
import type { Port } from '@/core/site/kind';
import { type Layout, end, layout } from '@/core/site/layout';
import { readSite } from '@/core/site/saved';
import type { Setting, Site, Spot } from '@/core/site/types';
import { type Rand, anySite, some, standing, steps } from '../../../support/site/any';

vi.mock('@/core/site/belts/all', async (real) => {
  const [{ BELTS }, { TURNS }] = await Promise.all([real<typeof import('@/core/site/belts/all')>(), import('../../../support/site/stages/turns')]);
  return { BELTS: [...TURNS, ...BELTS] };
});

const REACH = { ends: 0.6, edges: 0.15 }, ALT = { ends: 0, edges: 0 }, SAME = 1e-9;

interface Joined {
  key: string;
  a: string;
  b: string;
  off: number;
}

/** What is joined, and how far the two ends are from each other. */
function joints({ next, items }: Layout): Joined[] {
  const port = (id: string, p: string): Port => items.get(id)!.ports.find((o) => o.id === p)!;
  return [...next].map(([from, to]) => {
    const dot = from.lastIndexOf('.'), a = from.slice(0, dot), p = port(a, from.slice(dot + 1)).at, q = port(to.item, to.port).at;
    return { key: `${from} ${end(to.item, to.port)}`, a, b: to.item, off: Math.max(Math.hypot(p.x - q.x, p.y - q.y), Math.abs(p.z - q.z), Math.abs(turn(p.yaw - q.yaw))) };
  });
}

/** The site as it is now, worked out, once all that must hold after any change does. */
function sound(was: Site, now: Site, told: string): Layout {
  expect([now.items.map((i) => i.id), now.robots?.map((r) => r.key)], told).toEqual([was.items.map((i) => i.id), was.robots?.map((r) => r.key)]);
  // NaN is null in JSON, so that a site with one doesn't read back.
  const saved = JSON.stringify(now), l = layout(now);
  expect(JSON.stringify(readSite(JSON.parse(saved))), told).toBe(saved);
  expect(joints(l).filter((j) => j.off > SAME), told).toEqual([]);
  return l;
}

const spots = ({ items, robots = [] }: Site): Spot[] => [...items, ...robots].map((o) => o.at);
const furthest = (a: Site, b: Site): number => Math.max(...spots(a).map((p, i) => Math.hypot(p.x - spots(b)[i].x, p.y - spots(b)[i].y)));
const lost = (was: Layout, now: Layout): Joined[] => { const keys = new Set(joints(now).map((j) => j.key)); return joints(was).filter((j) => !keys.has(j.key)); };

/** So many stages, each with what is on it to be picked. */
function each(from: number, many: number, look: (rand: Rand, was: Site, l: Layout, ids: string[], told: string) => void) {
  for (let seed = from; seed < from + many; seed++) {
    const rand = rng(seed), was = anySite(rand, 2 + Math.floor(rand() * 5)), l = layout(was);
    look(rand, was, l, [...was.items.map((i) => i.id), ...(was.robots ?? []).map((r) => r.key)], `stage ${seed}`);
  }
}
const picked = (rand: Rand, ids: string[]): string[] => Array.from({ length: 1 + Math.floor(rand() * rand() * 4) }, () => some(rand, ids));

/** What is dragged and how far: anywhere, but mostly to where an end of it comes near a free one that it fits. */
function pull(rand: Rand, l: Layout, all: string[]): { ids: string[]; by: { x: number; y: number } } {
  const near = () => (rand() - 0.5) * 0.8, ends = [...l.items].flatMap(([item, { ports }]) => ports.map(({ id, at, way }) => ({ item, at, way, free: !partner(l, item, id) })));
  const pairs = ends.flatMap((p) => ends.filter((q) => q.free && q.item !== p.item && Math.abs(turn(p.at.yaw - q.at.yaw + (p.way === q.way ? Math.PI : 0))) < 0.6).map((q) => [p, q]));
  if (!pairs.length || rand() < 0.25) return { ids: picked(rand, all), by: { x: near() * 9, y: near() * 9 } };
  const [p, q] = some(rand, pairs), ids = [p.item, ...(rand() < 0.3 ? joined(l, [p.item]) : rand() < 0.3 ? picked(rand, all) : [])];
  return { ids, by: { x: q.at.x - p.at.x + near(), y: q.at.y - p.at.y + near() } };
}

it('drags: joints are exact or not there, what is dragged and what stays keep theirs, and the opposite drag leads back', () => {
  let caught = 0;
  each(1, 200, (rand, was, l, all, stage) => {
    for (let k = 0; k < 3; k++) {
      const { ids, by } = pull(rand, l, all), reach = rand() < 0.2 ? ALT : REACH, robots = standing(was);
      // Told, as it always is, what it held on to a little earlier.
      const { hold: before } = dragged(l, ids, { x: by.x * 0.96, y: by.y * 0.96 }, reach, robots), { site: now, hold } = dragged(l, ids, by, reach, robots, before), told = `${stage}.${k}: ${ids} by ${by.x}, ${by.y}`;
      const after = sound(was, now, told);
      expect(lost(l, after).filter((j) => ids.includes(j.a) === ids.includes(j.b)), told).toEqual([]);
      if (hold?.by === 'end' && now !== was) {
        caught++;
        expect(joints(after).length, told).toBeGreaterThan(joints(l).filter((j) => ids.includes(j.a) === ids.includes(j.b)).length);
      }
      // What joined or went into a wall has been turned, and what stood off the grid is on it now.
      const first = [...was.items.map((i) => i.id), ...(was.robots ?? []).map((r) => r.key)].indexOf(ids[0]), [a, b] = [spots(was)[first], spots(now)[first]];
      if (hold?.by === 'end' || hold?.by === 'wall' || [a.x, a.y].some((v) => Math.abs(v * 10 - Math.round(v * 10)) > 1e-6)) continue;
      expect(furthest(was, dragged(after, ids, { x: a.x - b.x, y: a.y - b.y }, ALT, standing(now)).site), told).toBeLessThan(SAME);
    }
  });
  expect(caught).toBeGreaterThan(100);
});

it('turns and nudges: no joint is lost, and turning back leads back', () => {
  each(1001, 200, (rand, was, l, all, stage) => {
    const ids = picked(rand, all), angle = rand() < 0.7 ? Math.floor(rand() * 24 - 12) * (Math.PI / 12) : rand() * 6 - 3, told = `${stage}: ${ids} by ${angle}`;
    const now = turned(l, ids, angle), after = sound(was, now, told);
    if (!mayTurn(l, ids)) expect(now, told).toBe(was);
    expect(lost(l, after), told).toEqual([]);
    if (!ids.some((id) => ['hall', 'fence', 'gate', 'sign'].includes(l.items.get(id)?.kind.id ?? ''))) expect(furthest(was, turned(after, ids, -angle)), told).toBeLessThan(SAME);
    expect(lost(l, sound(was, nudged(l, ids, { x: some(rand, [0.1, -1]), y: 0 }), told)), told).toEqual([]);
  });
});

it('pulls ends: the other end stays, and what was joined stays joined', () => {
  each(2001, 150, (rand, was, l, _all, stage) => {
    for (const { id } of was.items) for (const { grip } of handles(l, id).slice(0, 1)) {
      const by = rand() * 5 - 2, told = `${stage}: ${id} by ${by}`, { site: now, value } = pulled(l, id, grip, by, REACH), after = sound(was, now, told);
      const [a, b] = [l, after].map((o) => { const p = o.items.get(id)!, g = p.kind.grips!(p.it); return out(p.item.at, g[g[grip].across].at); });
      expect(Math.hypot(a.x - b.x, a.y - b.y), told).toBeLessThan(SAME);
      const { kind, it: { set } } = after.items.get(id)!;
      expect(set[kind.grips!(after.items.get(id)!.it)[grip].field], told).toBe(value);
      expect(lost(l, after), told).toEqual([]);
    }
  });
});

it('changes settings: goods still come in where they did, and only a ring opens, or what cannot take on a height', () => {
  /** Whether the two are joined some other way round as well. */
  const ring = (l: Layout, { key, a, b }: Joined) => {
    const seen = new Set<string>(), all = joints(l).filter((j) => j.key !== key), go = (id: string): void => { if (!seen.has(id)) { seen.add(id); for (const j of all) if (j.a === id || j.b === id) go(j.a === id ? j.b : j.a); } };
    go(a);
    return seen.has(b);
  };
  each(3001, 300, (rand, was, l, _all, stage) => {
    const { id } = some(rand, was.items), p = l.items.get(id)!, [name, f] = some(rand, Object.entries(p.kind.fields));
    const v: Setting = f.type === 'number' ? steps(rand, f.min, f.max, f.step) : f.type === 'choice' ? some(rand, f.options)[0] : f.type === 'switch' ? rand() < 0.5 : p.it.set[name], told = `${stage}: ${name} of ${id} is ${v}`;
    const after = sound(was, adjusted(l, id, { [name]: v }), told), inlet = (o: Layout) => o.items.get(id)!.ports.find((q) => q.way === 'in')?.at, [a, b] = [inlet(l), inlet(after)];
    if (a && b) expect(Math.hypot(a.x - b.x, a.y - b.y), told).toBeLessThan(SAME);
    expect(['height', 'rise'].includes(name) ? [] : lost(l, after).filter((j) => !ring(l, j)), told).toEqual([]);
  });
});

it('moves corners: two always stay, and a round stays one', () => {
  const closed = (path: readonly (readonly [number, number])[]) => path.length > 3 && Math.hypot(path[0][0] - path.at(-1)![0], path[0][1] - path.at(-1)![1]) < 0.1;
  each(4001, 300, (rand, was, l, _all, stage) => {
    for (const [id, { item, kind, it: { path } }] of l.items) if (kind.path) {
      const i = Math.floor(rand() * path.length), { x, y } = out(item.at, { x: path[i][0], y: path[i][1], yaw: 0 }), at = { x: x + rand() * 6 - 3, y: y + rand() * 6 - 3 }, told = `${stage}: corner ${i} of ${id} to ${at.x}, ${at.y}`;
      for (const now of [cornerTo(l, id, i, at, rand() < 0.2 ? ALT : REACH).site, cornerGone(l, id, i), cornerAdded(l, id, i, at)]) {
        const then = sound(was, now, told).items.get(id)!.it.path;
        expect(then.length, told).toBeGreaterThan(1);
        if (closed(path) && then.length > 2) expect(closed(then), told).toBe(true);
      }
    }
  });
});

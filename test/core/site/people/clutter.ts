/** People at work with things put down round them anywhere and at any angle, as somebody does who just tries the stage out. */
import { rng } from '@/core/math/random/rng';
import { layout } from '@/core/site/layout';
import { overlap } from '@/core/site/solids';
import type { Item, Settings, Site } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const Q = Math.PI / 2, EMPTY = { load: 'none' };
const blanks = [item('infeed-1', 2.6, -3.45, Q, { every: 9, what: 'blank', width: 0.4 }), item('belt-1', 2.6, -2, Q, { length: 2, width: 0.4 })];
const away = [item('belt-2', 2.8, 2.4, 0, { length: 1.6 }), item('outfeed-1', 4.05, 2.4)];
const carrier = (x: number, y: number, from: string, to: string, n = 1): Item => item(`carrier-${n}`, x, y, 0, { from, to });
const operator = (x: number, y: number, at: string, from = '', to = '', n = 1): Item => item(`operator-${n}`, x, y, 0, { at, from, to });

const WORKS = {
  belts: [item('infeed-1', -1.45, 0, 0, { every: 6 }), item('belt-1', 0, 0, 0, { length: 2 }), item('belt-2', 1, 4, 0, { length: 3 }), item('outfeed-1', 2.95, 4), carrier(2, 2, 'belt-1', 'belt-2')],
  pallets: [item('pallet-1', 0, 0, 0, { load: 'carton' }), item('pallet-2', 3.4, 2, 0, EMPTY), carrier(1.7, 1, 'pallet-1', 'pallet-2')],
  shelf: [item('shelf-1', 0, 0, 0, { load: 'box', filled: 60 }), item('trolley-2', 3.4, 2, Math.PI, EMPTY), carrier(1.7, 1, 'shelf-1', 'trolley-2')],
  press: [item('press-1', 0, 0, 0, { cycle: 8 }), ...blanks, ...away, operator(2.2, 0.4, 'press-1', 'belt-1', 'belt-2')],
  'two carriers': [
    item('pallet-1', 0, 0, 0, { load: 'tote' }), item('pallet-2', 3.8, 2.4, 0, EMPTY), item('pallet-3', 3.8, -1.6, 0, EMPTY),
    carrier(1.9, 1, 'pallet-1', 'pallet-2'), carrier(1.9, -1, 'pallet-1', 'pallet-3', 2), item('passer-1', 0, 0, 0, {}, [[1.9, -3], [1.9, 4]]),
  ],
  mill: [item('mill-1', 0, 0, 0, { cycle: 25 }), item('trolley-1', 2.6, -2.6), item('shelf-2', 2.6, 2.6, -Q, EMPTY), operator(3, 0.2, 'mill-1', 'trolley-1', 'shelf-2')],
  lathe: [item('lathe-1', 0, 0, 0, { cycle: 25 }), item('trolley-1', 2.6, -2.6, 0, { load: 'bar' }), item('pallet-2', 2.9, 2.6, 0, EMPTY), operator(3, 0.2, 'lathe-1', 'trolley-1', 'pallet-2')],
  'press by hand': [item('press-1', 0, 0, 0, { cycle: 10, auto: false }), item('trolley-1', 2, -2.4), item('trolley-2', 2.2, 2.4, 0, EMPTY), operator(2.6, 0.2, 'press-1', 'trolley-1', 'trolley-2')],
  'bench and rack': [item('bench-1'), item('shelf-1', 3.4, -2.4, Q, { type: 'flow', boxes: 'carton' }), item('pallet-2', 2.4, 2.4, 0, EMPTY), operator(2.6, 0.2, 'bench-1', 'shelf-1', 'pallet-2')],
  'bench beside a press': [item('bench-1'), operator(2, 1, 'bench-1'), item('press-1', 0, 3.4), operator(2, 2.4, 'press-1', '', '', 2), item('passer-1', 0, 0, 0, {}, [[1.4, -2.5], [1.4, 5]])],
  'bench and belts': [
    item('bench-1'), item('infeed-1', 3, -3.85, Q, { every: 9 }), item('belt-1', 3, -2.4, Q, { length: 2 }), item('belt-2', 3.2, 2.8, 0, { length: 1.6 }), item('outfeed-1', 4.45, 2.8),
    operator(2.6, 0.2, 'bench-1', 'belt-1', 'belt-2'),
  ],
} satisfies Record<string, readonly Item[]>;

export type Work = keyof typeof WORKS;

const THINGS: readonly (readonly [kind: string, set: Settings])[] = [['cabinet', {}], ['bench', { length: 0.6, depth: 0.4 }], ['trolley', EMPTY], ['bench', { length: 1.4 }], ['pallet', { load: 'carton', cartons: 3 }]];

const solidsOf = (items: readonly Item[]) => [...layout(site(...items)).items.values()].filter((p) => p.kind.group !== 'people').flatMap((p) => p.solids.filter((s) => !s.mark));

/** This work with two to seven things dropped round it, in nothing and on nobody. */
export function cluttered(work: Work, seed: number): Site {
  const next = rng(seed * 7919 + 5), base: readonly Item[] = WORKS[work], people = base.filter((i) => /^(carrier|operator|passer)/.test(i.id)), items = [...base], many = base.length + 2 + Math.floor(next() * 6);
  for (let k = 0; k < 40 && items.length < many; k++) {
    const [kind, set] = THINGS[Math.floor(next() * THINGS.length)], x = -1 + next() * 6, y = -2.5 + next() * 7.5, yaw = next() < 0.5 ? Math.floor(next() * 4) * Q : next() * 6.28;
    const thing = item(`${kind}-${20 + k}`, x, y, yaw, set), solids = solidsOf([thing]);
    const isOn = (one: Item) => solids.some((s) => Math.hypot(one.at.x - s.at.x, one.at.y - s.at.y) < 0.35 + Math.hypot(s.size[0], s.size[1]) / 2);
    if (!people.some(isOn) && !solids.some((a) => solidsOf(items).some((b) => overlap(a, b) > 0.001))) items.push(thing);
  }
  return site(...items);
}

/** Stand-ins for machines that are loaded by hand, for those who do it, and for what stands about to be taken from. */
import { into, upon } from '@/core/site/frames';
import type { Good, GoodId } from '@/core/site/goods';
import type { Field, ItemField, Kind } from '@/core/site/kind';
import { bodySolid, standing } from '@/core/site/people/person';
import type { Now } from '@/core/site/run/behaviour';

interface Work { left: number; holds: 'nothing' | 'raw' | 'done' }

/** A block with a place in its front, where a part lies for `cycle` seconds. */
function machine(id: string, label: string, takes: readonly GoodId[], done: string): Kind<{ cycle: number }, Work> {
  const at = upon(1, 0.6), isRaw = (g: Good) => takes.includes(g.what) && !g.done.includes(done);
  return {
    id, group: 'machines', label, hint: 'Stands in', takes, fields: { cycle: { type: 'number', label: 'Time a part', min: 1, max: 600, step: 1, start: 5, unit: 's' } },
    solids: () => [{ part: 'back', shape: 'box', at: upon(0, -0.2), size: [1.3, 1.76, 2.1] }, { part: 'base', shape: 'box', at: upon(0, 0.6575), size: [0.415, 1.76, 0.9] }],
    stands: () => [{ x: 1.265, y: 0.1, yaw: Math.PI }],
    nests: (_, good) => (takes.includes(good.what) ? [at] : []),
    runs: {
      start: () => ({ left: 0, holds: 'nothing' }),
      step(now) {
        const { m, dt } = now, [good] = now.goods();
        if (good && isRaw(good) && (m.left -= dt) <= 0) good.done.push(done);
        m.holds = !good ? 'nothing' : isRaw(good) ? 'raw' : 'done';
      },
      lay: (now, good) => (!now.goods().length && isRaw(good) ? at : null),
      laid: (now) => void (now.m.left = now.it.set.cycle),
      frees: (now, good) => now.m.holds !== 'raw' || !isRaw(good),
      says: ({ holds }) => ({ state: holds === 'raw' ? 'works' : 'waits', text: holds === 'raw' ? 'Works' : 'Waits' }),
      adapt: () => {},
    },
  };
}

const stop = (label: string, takes: (k: Kind) => boolean): ItemField => ({ type: 'item', label, start: '', takes: (k) => !!k.stands && takes(k) });
const holds = (k: Kind): boolean => k.group === 'belts' || k.group === 'storage';
const look: Field = { type: 'number', label: 'Looks', min: 1, max: 8, step: 1, start: 1, unit: '' };

/** Hands a good over at once, one thing a second, without walking. */
function hand(now: Now<Record<string, string>, { wait: number }>): void {
  const { m, it: { set: { from, at, to } }, around } = now, [good] = now.goods();
  if ((m.wait -= now.dt) > 0) return;
  m.wait = 1;
  const next = (g: Good) => (at && !g.done.length ? at : to), room = (g: Good) => !!next(g) && around.places(g, next(g)).length > 0;
  if (!good) return void [...(at ? around.offers(at).filter((g) => g.done.length) : []), ...(from ? around.offers(from) : [])].filter(room).slice(0, 1).forEach((g) => around.take(g));
  const [place] = next(good) ? around.places(good, next(good)) : [];
  if (!place) return;
  good.at = into(now.at, place);
  around.put(good, next(good), place);
}

function person(id: string, label: string, fields: Record<string, ItemField>): Kind {
  return {
    id, group: 'people', label, hint: 'Stands in', fields: { ...fields, look }, solids: () => [bodySolid(standing())],
    runs: { start: () => ({ wait: 0 }), step: (now) => hand(now as Now<Record<string, string>, { wait: number }>), frees: () => false, says: () => ({ state: 'works', text: 'Works' }), adapt: () => {} },
  };
}

const LOAD = [0, 1, 2, 3, 4, 5].map((i) => upon(0.15 + 0.3 * Math.floor(i / 2), 0, i % 2 ? 0.25 : -0.25, Math.PI / 2));

/** A pallet with six cartons on it, or none. */
const pallet: Kind = {
  id: 'pallet', group: 'storage', label: 'Pallet', hint: 'Stands in', fields: { load: { type: 'choice', label: 'Loaded with', options: [['carton', 'Cartons'], ['none', 'Nothing']], start: 'carton' } },
  solids: () => [{ part: 'pallet', shape: 'box', at: upon(0), size: [1.2, 0.8, 0.15], top: true }],
  stands: () => [{ x: 0.95, y: 0, yaw: Math.PI }, { x: -0.95, y: 0, yaw: 0 }],
  nests: (_, good) => (good.what === 'carton' ? LOAD : []),
  stock: ({ set }) => (set.load === 'none' ? [] : LOAD.map((at) => ({ what: 'carton' as const, at }))),
};
const rack: Kind = {
  id: 'rack', group: 'storage', label: 'Pallet rack', hint: 'Stands in', fields: {},
  solids: () => [-1.4, 1.4].flatMap((y) => [-0.5, 0.5].map((x) => ({ part: 'post', shape: 'box' as const, at: upon(0, x, y), size: [0.1, 0.1, 4] as const }))).map((s) => ({ ...s, size: [...s.size] })),
  stands: () => [{ x: 0.95, y: 0, yaw: Math.PI }],
};

export const TENDED: readonly Kind[] = [machine('mill', 'CNC mill', ['blank'], 'milled'), machine('lathe', 'Lathe', ['bar'], 'turned')];
export const WORKERS: readonly Kind[] = [
  person('operator', 'Operator', { at: stop('Works at', (k) => k.group === 'machines' || k.id === 'bench'), from: stop('Takes from', holds), to: stop('Brings to', holds) }),
  person('carrier', 'Carrier', { from: stop('Takes from', holds), to: stop('Brings to', holds) }),
  { ...person('passer', 'Passer-by', {}), path: [[0, 0], [4, 0]] },
];
export const STORES: readonly Kind[] = [pallet, rack];

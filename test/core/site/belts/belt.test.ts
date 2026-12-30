/** What the straight conveyors and their two ends do together. */
import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { THICK } from '@/core/site/building/parts/shell';
import { out } from '@/core/site/frames';
import type { GoodId } from '@/core/site/goods';
import type { Field, Solid } from '@/core/site/kind';
import { kindOf, made } from '@/core/site/kinds';
import { layout } from '@/core/site/layout';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import type { Item, Settings } from '@/core/site/types';
import { chain, item, portsOf, site } from '../../../support/site/made';
import { Watch } from '../../../support/site/watch';

const WHAT = Object.keys(GOODS) as GoodId[], ALL = ['belt', 'rollers', 'slope', 'infeed', 'outfeed'];
const count = (plant: Plant, id: string) => (plant.memory(id) as { count: number }).count;
const fieldsOf = (kind: string) => Object.entries(kindOf(kind)!.fields as Record<string, Field>);
/** Its smallest, its usual and its largest, at every height. */
const sizes = (kind: string): Settings[] => ['min', 'start', 'max'].flatMap((end) => [0.3, 0.85, 1.2].map((height) =>
  Object.fromEntries(fieldsOf(kind).flatMap(([k, f]) => (f.type === 'number' ? [[k, k === 'height' ? height : f[end as 'min']]] : [])))));
const inside = ([x, y, z]: number[], { at, size: [l, w, h] }: Solid) => Math.abs(x - at.x) < l / 2 + 1e-9 && Math.abs(y - at.y) < w / 2 + 1e-9 && z > at.z - 1e-9 && z < at.z + h + 1e-9;

/** Up to six of them end to end, as `chance` has it, at heights that fit, with a way in and a way out. */
function anyLine(chance: () => number): Item[] {
  const some = <T>(of: readonly T[]) => of[Math.floor(chance() * of.length)], from = (min: number, max: number, step: number) => Math.round((min + chance() * (max - min)) / step) * step;
  let height = from(0.3, 1.2, 0.05);
  const links: [string, Settings][] = [['infeed-1', { height, width: from(0.3, 1, 0.05), speed: from(0.1, 1, 0.05), every: from(1, 5, 0.5), what: some(WHAT) }]];
  for (let i = 0; i < 2 + Math.floor(chance() * 5); i++) {
    const kind = some(['belt', 'rollers', 'slope']), set = { height, width: from(0.4, 1, 0.05), speed: from(0.1, 1, 0.05), length: from(kind === 'slope' ? 1.5 : 0.5, kind === 'slope' ? 6 : 4, 0.1), ...(kind === 'slope' && { rise: from(-0.9, 0.9, 0.05) }) };
    links.push([`${kind}-${i + 1}`, set]);
    height = portsOf(item(links.at(-1)![0], 0, 0, 0, set)).find((p) => p.way === 'out')!.at.z;
  }
  return chain({ x: 0, y: 0, yaw: chance() * 6 }, ...links, ['outfeed-1', { height, width: from(0.3, 1, 0.05), speed: from(0.1, 1, 0.05) }]);
}

describe('straight conveyors in a line', () => {
  it('join whatever sizes they have, and bring goods on without a jump, a touch or a loss', () => {
    const chance = rng(11);
    let out = 0;
    for (let n = 0; n < 30; n++) {
      const items = anyLine(chance), plant = new Plant(site(...items)), text = () => JSON.stringify(items.map((i) => [i.id, i.set]));
      if (plant.layout.next.size !== items.length - 1) throw new Error(`not joined: ${text()}`);
      const watch = new Watch(plant).run(30, n % 3 ? 1 / 30 : 1 / 6);
      if (watch.wrong.size) throw new Error(`${JSON.stringify([...watch.wrong])}: ${text()}`);
      expect(count(plant, 'infeed-1')).toBe(plant.goods.size + count(plant, 'outfeed-1'));
      out += count(plant, 'outfeed-1');
    }
    expect(out).toBeGreaterThan(50);
  });

  it('bring as many through at ten times the speed, or in steps of any length, also when more comes than they can take', () => {
    for (const [what, every] of [['carton', 3], ['tote', 1]] as const) {
      const line = () => new Plant(site(...chain({ x: 0, y: 0, yaw: 1 }, ['infeed-1', { what, every }], ['belt-1'], ['rollers-1', { length: 3 }], ['slope-1'], ['belt-2', { height: 1.2, length: 1 }], ['slope-2', { height: 1.2, rise: -0.35 }], ['rollers-2'], ['outfeed-1'])));
      const [one, ...others] = [1 / 60, 10 / 60, 0.021].map((frame) => {
        const plant = line(), watch = new Watch(plant).run(100, frame);
        expect([...watch.wrong]).toEqual([]);
        return [count(plant, 'infeed-1'), count(plant, 'outfeed-1'), plant.goods.size];
      });
      expect(one[1]).toBeGreaterThan(15);
      for (const other of others) expect(other).toEqual(one);
    }
  });
});

describe('a wall', () => {
  it('is opened for all of a conveyor that runs through it, and for goods on it', () => {
    for (const kind of ALL) for (const set of sizes(kind)) {
      const k = kindOf(kind)!, it = made(k, item(`${kind}-1`, 0, 0, 0, set)), gaps = k.opens!(it), part = [...k.solids(it)];
      for (const p of k.ports!(it)) part.push({ part: 'good', shape: 'box', at: p.at, size: [0, GOODS.tote.size[1], GOODS.carton.size[2]] });
      for (const { at, size: [l, w, h] } of part) for (const i of [-0.5, -0.2, 0, 0.2, 0.5]) for (const j of [-0.5, 0.5]) for (const z of [0, 0.5, 1]) {
        const p = [at.x + i * l, at.y + j * w, at.z + z * h];
        if (!gaps.some((g) => inside(p, g))) throw new Error(`${kind} ${JSON.stringify(set)}: nothing open at ${p}`);
      }
    }
  });

  it('of a hall is open round each that goes right through, wherever along it and at an angle', () => {
    // Its front wall goes from x = 0 to THICK.
    const hall = item('hall-1', -10, 0, 0, { length: 20, width: 12, height: 4 });
    let through = 0;
    for (const kind of ALL) for (const set of sizes(kind).filter((s) => s.height === 0.85)) for (const yaw of [0, 0.4, Math.PI]) {
      const k = kindOf(kind)!, own = k.solids(made(k, item(`${kind}-1`, 0, 0, 0, set))), wide = Math.max(...own.map((s) => s.size[1]));
      const ends = [Math.min(...own.map((s) => s.at.x - s.size[0] / 2)), Math.max(...own.map((s) => s.at.x + s.size[0] / 2))];
      for (let x = -1.05; x < 1.1; x += 0.1) {
        const [a, b] = ends.map((e) => [-wide / 2, wide / 2].map((y) => out({ x, y: 0.5, yaw }, { x: e, y, yaw: 0 }).x)).sort((p, q) => p[0] - q[0]);
        if (Math.max(...a) > 0 || Math.min(...b) < THICK) continue;
        through++;
        const { items } = layout(site(hall, item(`${kind}-1`, x, 0.5, yaw, set))), walls = items.get('hall-1')!.solids.filter((s) => s.part === 'wall');
        const hit = items.get(`${kind}-1`)!.solids.find((s) => walls.some((w) => overlap(w, s) > 1e-6));
        if (hit) throw new Error(`${kind} ${JSON.stringify(set)} at ${x.toFixed(2)}, ${yaw}: its ${hit.part} is in the wall`);
      }
    }
    expect(through).toBeGreaterThan(400);
  });
});

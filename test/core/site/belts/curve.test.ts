import { describe, expect, it } from 'vitest';
import { type CurveMemory, curve } from '@/core/site/belts/curve';
import { type CurveSet, bendOf } from '@/core/site/belts/parts/bend';
import { inner, outer } from '@/core/site/belts/parts/rails';
import { into, out, turned } from '@/core/site/frames';
import type { Good, GoodId } from '@/core/site/goods';
import type { Made, Solid } from '@/core/site/kind';
import { kindOf, made } from '@/core/site/kinds';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, item, portsOf, site } from '../../../support/site/made';
import { but, count, fed, lay, lostBy, shutAt } from '../../../support/site/stages/junctions';
import { Watch } from '../../../support/site/watch';

const WHAT = Object.keys(GOODS) as GoodId[], ANGLES = ['30', '45', '60', '90', '180'], HANDS = ['left', 'right'], ID = 'curve-1';
const SIZES = ANGLES.flatMap((angle) => HANDS.flatMap((side) => [[0.4, 0.2], [0.8, 0.6], [1.5, 1], [0.4, 1]].map(([radius, width]) => ({ angle, side, radius, width }))));
const of = (set: Settings) => made(curve, item(ID, 0, 0, 0, set)) as Made<CurveSet>;
const memory = (plant: Plant) => plant.memory(ID) as CurveMemory;
const corners = ({ size: [l, w] }: Good) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => ({ x: (i * l) / 2, y: (j * w) / 2, yaw: 0 }));

describe('a curve', () => {
  it('leads round by its angle, as wide as it is set, from where it is held to its way out', () => {
    for (const set of SIZES) {
      const [from, to] = portsOf(item(ID, 0, 0, 0, set)), way = bendOf(of(set).set), a = (Number(set.angle) * Math.PI) / 180, radius = set.radius + set.width / 2, hand = set.side === 'left' ? 1 : -1;
      const end = into(from.at, to.at);
      expect(from.at.yaw).toBeCloseTo(0, 12);
      expect(Math.abs(turned(end.yaw - hand * a))).toBeLessThan(1e-9);
      expect([end.x, end.y]).toEqual([expect.closeTo(radius * Math.sin(a), 9), expect.closeTo(hand * radius * (1 - Math.cos(a)), 9)]);
      expect(way.length).toBeCloseTo(radius * a, 9);
      expect(way.at(0)).toMatchObject({ x: from.at.x, y: from.at.y, z: from.at.z });
      expect(Math.hypot(way.at(way.length).x - to.at.x, way.at(way.length).y - to.at.y)).toBeLessThan(1e-9);
    }
  });

  it('turns goods with it: what lay along the line lies along it after the curve', () => {
    for (const set of SIZES.filter((s) => s.width >= 0.6)) {
      const plant = new Plant(fed(ID, set, ['tote'], { every: 5, hold: ['out'] })), watch = new Watch(plant).run(45);
      expect([...watch.wrong]).toEqual([]);
      expect(plant.on('belt-2').length).toBeGreaterThan(0);
      for (const g of plant.on('belt-2')) expect([g.at.y, turned(g.at.yaw)]).toEqual([expect.closeTo(0, 6), expect.closeTo(0, 6)]);
    }
  });

  it('keeps every corner of what it carries between its rails', () => {
    for (const set of SIZES) {
      const plant = new Plant(fed(ID, set, [set.width < 0.4 ? 'box' : 'tote'], { speed: 1 })), { radius, middle } = bendOf(of(set).set);
      let seen = 0;
      for (let i = 0; i < 400; i++) {
        plant.advance(1 / 30);
        for (const g of plant.on(ID)) for (const c of corners(g)) {
          const p = out(g.at, c), far = Math.hypot(p.x - middle.x, p.y - middle.y);
          seen++;
          expect(far).toBeGreaterThan(radius - inner(set.width));
          expect(far).toBeLessThan(radius + outer(set.width, radius));
        }
      }
      expect(seen).toBeGreaterThan(100);
    }
  });

  it('is entered as soon as there is room, also when others follow right after it', () => {
    for (const width of [0.2, 0.4, 0.6]) for (const angles of [['45', '30'], ['30', '30', '45'], ['90', '45', '30']]) {
      const on = { width }, what = width < 0.4 ? 'box' : 'carton', links = angles.map((angle, i): [string, Settings] => [`curve-${i + 1}`, { width, angle, radius: 0.55, side: HANDS[i % 2] }]);
      const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { width: 0.6, what, every: 3 }], ['belt-1', { ...on, length: 1 }], ...links, ['belt-2', { ...on, length: 1 }], ['outfeed-1', { width: 0.6 }])));
      expect([...new Watch(plant).run(60).wrong]).toEqual([]);
      expect(count(plant, 'outfeed-1')).toBeGreaterThan(8);
    }
  });

  it('makes a ring that goods go round in for good, whatever the angles add up from', () => {
    for (const angles of [['90', '90', '90', '90'], ['180', '180'], ['60', '30', '45', '45', '180'], ['45', '45', '90', '180']]) for (const side of HANDS) {
      const ids = angles.map((_, i) => `curve-${i + 1}`), plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0.3 }, ...angles.map((angle, i): [string, Settings] => [ids[i], { angle, side }]))));
      expect(plant.layout.next.size).toBe(angles.length);
      const goods = WHAT.flatMap((what, i) => lay(plant, what, ids[i % ids.length]) ?? []), been = new Map(goods.map((g) => [g.id, new Set<string | null>()]));
      expect(goods.length).toBeGreaterThanOrEqual(4);
      const watch = new Watch(plant, []);
      for (let i = 0; i < 120; i++) {
        watch.run(0.5);
        for (const g of goods) been.get(g.id)!.add(g.on);
      }
      expect([...watch.wrong]).toEqual([]);
      expect(plant.goods.size).toBe(goods.length);
      for (const on of been.values()) expect([...on].sort()).toEqual(ids);
    }
  });
});

describe('at the rails of a curve', () => {
  it('what is too wide for it waits outside, and it says why', () => {
    const items = chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { what: 'tote' }], ['belt-1'], [ID, { width: 0.3 }], ['belt-2']), plant = new Plant(site(...items)), watch = new Watch(plant).run(40);
    expect([...watch.wrong]).toEqual([]);
    expect(memory(plant).rides).toEqual([]);
    expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'Too narrow for a tote', wrong: true });
    plant.drop(plant.on('belt-1').sort((a, b) => b.at.x - a.at.x)[0]);
    plant.advance(1 / 30);
    expect(plant.says(ID)?.text).toBe('Empty');
  });

  it('what hangs out over the belt before it is pushed in as it goes on, a good deal of it is not', () => {
    for (const [y, yaw, text] of [[0.24, 0, 'Runs'], [-0.24, 0.12, 'Runs'], [0.29, 0, 'A small box hangs too far over the edge']] as const) for (const side of HANDS) {
      const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['belt-1'], [ID, { side }], ['belt-2']))), g = lay(plant, 'box', 'belt-1', { x: 0, y, z: 0.85, yaw })!;
      const watch = new Watch(plant, []);
      while (plant.time < 8 && !(g.on === ID && memory(plant).rides[0].s > 0.6)) watch.run(1 / 30);
      expect([...watch.wrong]).toEqual([]);
      expect(plant.says(ID)?.text).toBe(text);
      if (text !== 'Runs') continue;
      const [ride] = memory(plant).rides;
      expect(Math.abs(ride.side) + 0.1).toBeLessThanOrEqual(inner(0.6) + 1e-6);
      expect(Math.abs(ride.turn)).toBeLessThan(0.13);
    }
  });
});

describe('by hand', () => {
  it('goods can be set down on a curve where they lie between the rails and clear of others, and ride on', () => {
    for (const side of HANDS) {
      const plant = new Plant(site(...chain({ x: 1, y: 2, yaw: 0.7 }, [ID, { side }], ['belt-1'], ['outfeed-1']))), way = bendOf(of({ side }).set), at = way.at(0.6);
      const first = lay(plant, 'carton', ID, at)!;
      expect(Math.hypot(first.at.x - at.x, first.at.y - at.y) + Math.abs(turned(first.at.yaw - at.yaw))).toBeLessThan(1e-6);
      expect(lay(plant, 'carton', ID, way.at(0.9))).toBeNull();
      expect(lay(plant, 'box', ID, out(at, { x: 0, y: 0.3, yaw: 0 }) as typeof at)).toBeNull();
      expect(lay(plant, 'box', ID, way.at(1.3))).not.toBeNull();
      const watch = new Watch(plant).run(25);
      expect([...watch.wrong]).toEqual([]);
      expect(count(plant, 'outfeed-1')).toBe(2);
    }
  });

  it('a change keeps the goods that still have their place, and drops the others', () => {
    const plant = new Plant(fed(ID, {}, ['carton'], { every: 4, hold: ['out'] })), watch = new Watch(plant).run(60), was = plant.on(ID).length;
    expect(was).toBeGreaterThan(1);
    plant.refit(but(plant, ID, { speed: 0.1 }));
    expect(plant.on(ID).length).toBe(was);
    expect([...watch.changed().run(5).wrong]).toEqual([]);
    plant.refit(fed(ID, { angle: '30' }, ['carton'], { every: 4, hold: ['out'] }));
    expect(plant.on(ID).length).toBeLessThan(was);
    expect([...watch.changed().run(20).wrong]).toEqual([]);
  });

  it('loses nothing by another speed, however full it is', () => {
    for (const [angle, what] of [['60', 'box'], ['90', 'carton'], ['180', 'carton']] as [string, GoodId][])
      expect(lostBy(new Plant(fed(ID, { angle, radius: 0.4 }, [what], { hold: ['out'] })), ID, [0.35, 0.3, 0.35, 0.3, 0.35].map((speed) => ({ speed })), 6.1)).toBe(0);
  });

  it('keeps the corners of a long good clear of what stands past its end, though a short one is between them', () => {
    for (const yaw of [0, Math.PI / 2]) {
      const on = { width: 0.5, hold: true }, plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['belt-1', { width: 0.5 }], [ID, { width: 0.5, radius: 0.45, side: 'right' }], ['belt-2', { ...on, length: 1.2 }])));
      const put = (what: GoodId, id: string, x: number, turn = 0) => expect(lay(plant, what, id, { x, y: 0, z: 0.85, yaw: turn })).not.toBeNull();
      // They leave the first carton just enough room to be handed on.
      put('tote', 'belt-2', 0.3);
      put('box', 'belt-2', -0.17);
      put('carton', 'belt-1', 0.45);
      put('bar', 'belt-1', 0.15);
      put('carton', 'belt-1', yaw ? -0.1 : -0.15, yaw);
      expect([...new Watch(plant).run(20).wrong]).toEqual([]);
      expect([plant.on('belt-2').length, plant.on(ID).length]).toEqual([3, 2]);
    }
  });

  it('opens a wall right through, wherever it leads through that', () => {
    for (const set of SIZES) {
      const way = bendOf(of(set).set);
      for (let s = 0; s < way.length; s += 0.06) for (const slant of [-0.3, 0, 0.3]) {
        const at = way.at(s), shut = shutAt(kindOf('curve')!, set, { ...at, yaw: at.yaw + slant }, set.width);
        if (shut) throw new Error(`${JSON.stringify(set)}: shut at ${JSON.stringify(shut)}, ${s} along it, slant ${slant}`);
      }
    }
  });

  it('a wall is opened for all of it and of what goes round on it', () => {
    const inside = (p: { x: number; y: number; z: number }, { at, size: [l, w, h] }: Solid) => {
      const { x, y } = into(at, { ...p, yaw: 0 });
      return Math.abs(x) < l / 2 + 1e-9 && Math.abs(y) < w / 2 + 1e-9 && p.z > at.z - 1e-9 && p.z < at.z + h + 1e-9;
    };
    for (const set of SIZES) {
      const it = of(set), way = bendOf(it.set), gaps = curve.opens!(it), good = { size: [Math.min(0.6, 1.5 * set.width), Math.min(0.4, set.width), 0.3] } as Good;
      const parts = [...curve.solids(it).map((s) => ({ at: s.at, size: s.size })), ...Array.from({ length: 9 }, (_, i) => ({ at: way.at((way.length * i) / 8), size: good.size }))];
      for (const { at, size } of parts) for (const c of corners({ size } as Good)) for (const z of [at.z, at.z + size[2]]) {
        const p = { ...out(at, c), z };
        if (Math.abs(into(way.at(0), p).x) < 0.35 || Math.abs(into(way.at(way.length), p).x) < 0.35) continue;
        if (!gaps.some((g) => inside(p, g))) throw new Error(`${JSON.stringify(set)}: nothing open at ${JSON.stringify(p)}`);
      }
    }
  });
});

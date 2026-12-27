import { describe, expect, it, vi } from 'vitest';
import { verdict } from '@/core/site/run/counts/verdict';
import { Plant } from '@/core/site/run/plant';
import type { Item, Settings } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';
import { at, benches, go, joining, line, meeting, milling, mills, parting, ring, said, sorting } from '../../../../support/site/stages/shops';

vi.mock('@/core/site/belts/all', async () => ({ BELTS: (await import('../../../../support/site/stages/kinds')).BELTS }));
vi.mock('@/core/site/machines/all', async () => ({ MACHINES: (await import('../../../../support/site/stages/kinds')).MACHINES }));
vi.mock('@/core/site/people/all', async () => ({ PEOPLE: (await import('../../../../support/site/stages/kinds')).PEOPLE }));

const after = (minutes: number, items: Item[]) => said(go(new Plant(site(...items)), minutes));
/** All that is said in the first minutes, looked at once a second, each sentence once. */
const heard = (minutes: number, items: Item[]): string[] => {
  const plant = new Plant(site(...items));
  return [...new Set(Array.from({ length: minutes * 60 }, () => said(go(plant, 1 / 60))))];
};
/** The same, but for some settings of one thing. */
const but = (items: Item[], id: string, set: Settings): Item[] => items.map((i) => (i.id === id ? { ...i, set: { ...i.set, ...set } } : i));
/** The same once more, 9 m beside it, each thing with a number that is higher by 4. */
const second = (items: Item[]): Item[] => {
  const later = (v: unknown) => (typeof v === 'string' ? v.replace(/-(\d)$/, (_, n) => `-${Number(n) + 4}`) : v);
  return items.map((i) => ({ ...i, id: later(i.id) as string, at: { ...i.at, y: i.at.y + 9 }, set: Object.fromEntries(Object.entries(i.set).map(([k, v]) => [k, later(v)])) as Settings }));
};
const without = (items: Item[], ...ids: string[]) => items.filter(({ id }) => !ids.includes(id));

describe('what a site lacks', () => {
  it('is where parts come in', () => {
    const none = 'Nothing comes in yet. Put Parts in at the start of a belt.';
    expect([after(0.1, []), after(0.1, chain(at(0), ['belt-1'], ['outfeed-1']))]).toEqual([none, none]);
    const plant = go(new Plant(site(...line({}, ['belt-1']))), 1);
    plant.refit(site(...without(line({}, ['belt-1']), 'infeed-1')));
    expect(said(go(plant, 0.1))).toBe('Nothing comes in any more. Put Parts in at the start of a belt.');
  });

  it('is someone at a machine, unless a robot loads it', () => {
    const plant = new Plant(site(...without(milling(20), 'operator-1')));
    expect([said(plant), verdict(plant).operator]).toEqual(['Nobody loads [CNC mill].', 'mill-1']);
    const [good] = go(plant, 0.2).goods.values();
    plant.take(good, null, 'r2');
    plant.put(good, 'mill-1', plant.places(good, 'mill-1')[0]);
    expect(said(plant)).not.toContain('Nobody');
  });

  it('is no operator where a robot is to work, but what that is to take', () => {
    const robots = (set: Record<string, string>) => ({ ...site(...without(milling(20), 'operator-1')), robots: [{ key: 'main', at: at(0, 5), set }] });
    expect(verdict(new Plant(robots({ at: 'mill-1', to: 'belt-2' })))).toEqual({ words: ['Nobody loads ', { thing: 'mill-1' }, '.'] });
    expect(said(new Plant(robots({ from: 'belt-1', at: 'mill-1', to: 'belt-2' })))).not.toContain('Nobody');
  });

  it('is who brings parts to it, where somebody only works there or only empties it', () => {
    const asks = (set: Record<string, string>) => {
      const plant = new Plant(site(...without(milling(20), 'operator-1'), item('operator-1', 4, 0, 0, { to: 'belt-2', ...set })));
      return [said(plant), verdict(plant).operator];
    };
    expect(asks({ at: 'mill-1' })).toEqual(['Nobody loads [CNC mill].', undefined]);
    expect(asks({ from: 'mill-1' })).toEqual(['Nobody loads [CNC mill].', 'mill-1']);
  });

  it.each([
    ['a free end', chain(at(0), ['infeed-1'], ['belt-1'], ['belt-3']), 'Nothing leaves yet. Put Parts out at the free end of [Belt 3].'],
    ['a machine that is never emptied', without(milling(20), 'belt-2', 'outfeed-1'), 'Nothing leaves yet. Put Parts out next to [CNC mill].'],
    ['a bench', [...chain(at(0), ['infeed-1'], ['belt-1']), item('bench-1', 6), item('operator-1', 5, 0, 0, { from: 'belt-1', to: 'bench-1' })], 'Nothing leaves yet. Parts end on [Workbench].'],
    ['a gap before Parts out', [...chain(at(0), ['infeed-1'], ['belt-1']), item('outfeed-1', 6)], 'Nothing leaves yet. No way leads from [Belt] to [Parts out].'],
    ['a ring', ring(), 'Nothing leaves yet. No way leads to Parts out.'],
    ['one of two lines', [...line({}, ['belt-1']), ...chain(at(0, 5), ['infeed-2'], ['belt-2'])], 'What [Parts in 2] brings can’t leave. Put Parts out at the free end of [Belt 2].'],
  ])('is a way out: parts come to %s', (_, items, words) => {
    expect(after(0.5, items)).toBe(words);
    expect(after(3, items)).toBe(words);
  });

  it('is a way out again, once that is taken away', () => {
    const items = line({}, ['belt-1']), plant = go(new Plant(site(...items)), 1);
    plant.refit(site(...without(items, 'outfeed-1')));
    expect(said(go(plant, 0.1))).toBe('Nothing leaves any more. Put Parts out at the free end of [Belt].');
  });
});

describe('before anything can be said', () => {
  it('the first part is on its way, unless it stands', () => {
    expect(after(0.1, line({}, ['belt-1']))).toBe('The first part is on its way.');
    expect(after(0.8, milling(45))).toBe('The first part is on its way.');
    expect(after(1, line({}, ['belt-1'], ['belt-2', { hold: true }]))).toBe('Parts wait at the end of [Belt 2].');
    expect(after(2, line({}, ['station-1', { time: 1, bad: 1 }]))).toBe('Every part so far was turned down.');
    expect(after(1, line({ what: 'blank' }, ['belt-1'], ['rollers-1']))).toBe('[Rollers]: Metal blocks are too small for rollers.');
    expect(after(1, but(milling(20), 'operator-1', { lost: 1 }))).toBe('[Operator] can’t get to CNC mill.');
  });

  it('the first ones are out', () => {
    expect(heard(1, line({}, ['belt-1'])).slice(0, 3)).toEqual(['The first part is on its way.', 'The first part is out.', 'The first parts are out.']);
  });
});

describe('what holds a line up', () => {
  it.each([
    ['a belt that is full', line({ every: 1 }, ['belt-1'], ['belt-2']), '[Belt] sets the pace: 1.7 s a part. [Parts in] waits for it.'],
    ['a slow belt further on', line({ every: 2 }, ['belt-1'], ['belt-2', { speed: 0.15 }], ['belt-3']), '[Belt 2] sets the pace: 3.5 s a part. [Parts in] waits for it.'],
    ['a slow belt behind a station', line({ every: 1 }, ['belt-1'], ['station-1', { time: 0 }], ['belt-2', { speed: 0.2 }]), '[Belt 2] sets the pace: 2.6 s a part. [Parts in] waits for it.'],
    ['a station hardly slower than the belts', line({ every: 1 }, ['belt-1'], ['station-1', { time: 0.15 }], ['belt-2']), '[Inspection] sets the pace: 1.9 s a part. [Parts in] waits for it.'],
    ['a mill', milling(45), '[CNC mill] sets the pace: 53 s a part. [Parts in] waits for it.'],
    ['a mill, though some of its parts are turned down after it', milling(45, 2, 6, ['station-1', { time: 4, bad: 6 }], ['belt-3']), '[CNC mill] sets the pace: 53 s a part. [Parts in] waits for it.'],
    ['a mill, though bad parts leave the line before it', sorting([
      ...chain(at(0), ['infeed-1', { what: 'blank', every: 6 }], ['station-1', { time: 1, bad: 4 }], ['belt-1']), ...without(milling(45), 'infeed-1', 'belt-1'),
    ]), '[CNC mill] sets the pace: 53 s a part. [Parts in] waits for it.'],
    ['a slow belt behind a station that bad parts leave to the side', sorting(line({ every: 1 }, ['belt-1'], ['station-1', { time: 0, bad: 8 }], ['belt-2', { speed: 0.15 }])), '[Belt 2] sets the pace: 3.5 s a part. [Parts in] waits for it.'],
    ['a mill whose operator has as much to do', milling(8), '[CNC mill] sets the pace: 16 s a part. [Parts in] waits for it.'],
    ['the hands at a quick mill', milling(5, 8), '[Operator] sets the pace: 37 s a part. [Parts in] waits for them.'],
    ['the first of two mills', mills('after', 40, 20), '[CNC mill] sets the pace: 48 s a part. [Parts in] waits for it.'],
    // The belt between them has room for a quarter of an hour, so that Parts in waits for the first one still.
    ['the second of two mills', mills('after', 20, 40), '[CNC mill 2] sets the pace: 48 s a part.'],
    ['somebody at a bench', benches(20, 10), '[Operator] sets the pace: 28 s a part. [Parts in] waits for them.'],
    ['the second of two at benches', benches(20, 30), '[Operator 2] sets the pace: 38 s a part. [Parts in] waits for them.'],
    ['two mills on the same belts', mills('beside', 30, 30), '[CNC mill] and [CNC mill 2] set the pace: 19 s a part. [Parts in] waits for them.'],
    ['a station after two lines have met', meeting(6, 6, ['belt-3'], ['station-1', { time: 6 }]), '[Inspection] sets the pace: 7.7 s a part. [Parts in] and [Parts in 2] wait for it.'],
    ['a station, before another line joins', joining(line({ every: 6 }, ['station-1', { time: 15 }], ['belt-1'], ['merge-1']), 30), '[Inspection] sets the pace of its line: 17 s a part. [Parts in] waits for it.'],
    ['a mill, while another line keeps up', [...milling(45), ...chain(at(0, 9), ['infeed-3'], ['belt-8'], ['outfeed-3'])], '[CNC mill] sets the pace of its line: 53 s a part. [Parts in] waits for it.'],
    ['somebody at a bench, while another line keeps up', [...benches(20, 10), ...chain(at(0, 9), ['infeed-3'], ['belt-8'], ['outfeed-3'])], '[Operator] sets the pace of their line: 28 s a part. [Parts in] waits for them.'],
    // One a part of 53 s, and one of 38 s.
    ['one on each of two lines', [...milling(45), ...second(milling(30))], '[CNC mill] and [CNC mill 5] set the pace: 22 s a part.'],
    ['one on each of two lines, while a third keeps up', [...milling(45), ...second(milling(30)), ...chain(at(0, 19), ['infeed-3'], ['belt-8'], ['outfeed-3'])], '[CNC mill] and [CNC mill 5] set the pace of their lines: 22 s a part.'],
  ])('is %s', (_, items, words) => {
    expect(after(8, items)).toBe(words);
  });

  it.each([
    ['two lines that bring as much', meeting(5.5, 5.5, ['belt-3'], ['station-1', { time: 10 }]), '[Inspection] sets the pace: 12 s a part. [Parts in] and [Parts in 2] wait for it.'],
    ['a slow belt that parts are taken off at once', [
      ...chain(at(0), ['infeed-1', { every: 3.5 }], ['belt-1', { speed: 0.1 }]), item('operator-1', 3, 2, 0, { from: 'belt-1', to: 'belt-2', trip: 1.5 }), ...chain(at(4), ['belt-2'], ['outfeed-1']),
    ], '[Belt] sets the pace: 4.2 s a part. [Parts in] waits for it.'],
    ['a split before a slow way and a quick one', but(parting({ every: 2 }, 'turn', true), 'belt-1', { speed: 0.1 }), 'Parts wait at the end of [Split].'],
  ])('stays the same for as long as nothing changes: %s', (_, items, words) => {
    const plant = go(new Plant(site(...items)), 10);
    expect(new Set(Array.from({ length: 60 }, () => said(go(plant, 1 / 6))))).toEqual(new Set([words]));
  });

  it.each([
    ['the second of two who is hardly slower', benches(20, 21), 'Parts wait for [Operator].'],
    ['a side line that waits for gaps', meeting(6, 6), 'Parts wait in front of [Merge].'],
    ['a station before a line joins that creeps along behind', joining(line({ every: 2 }, ['belt-1'], ['station-1', { time: 0 }], ['merge-1'], ['belt-3', { speed: 0.08 }]), 30), 'Parts wait in front of [Merge].'],
    ['a line for bad parts that ends', sorting(line({ every: 4 }, ['station-1', { time: 1, bad: 3 }], ['belt-1']), false), 'Parts wait at the end of [Belt 7].'],
    ['one way that ends', parting({ every: 2 }, 'turn', false), 'Parts wait at the end of [Belt 2].'],
    ['parts that only go to an end', parting({ what: 'blank' }, 'blank', false), 'Parts wait at the end of [Belt 2].'],
    ['one slow way, while the other is open', but(parting({ every: 2 }, 'turn', true), 'belt-1', { speed: 0.05 }), 'Parts wait at the end of [Split].'],
    ['a mill on one of two ways, which is too slow for it', [
      ...without(parting({ what: 'blank', every: 9 }, 'turn', true), 'outfeed-1'), item('mill-1', 6, 3, 0, { cycle: 50 }),
      item('operator-1', 6, 2, 0, { from: 'belt-1', at: 'mill-1', to: 'belt-3' }), ...chain(at(8), ['belt-3'], ['outfeed-1']),
    ], 'Parts wait in front of [CNC mill].'],
    ['two slow ways', parting({ every: 2 }, 'turn', true, 0.05), 'Parts wait at the end of [Split].'],
  ])('is only told by the place where it can’t be told for sure: %s', (_, items, words) => {
    expect(after(6, items)).toBe(words);
  });
});

describe('a line that keeps up', () => {
  it('says so, and what could bring more', () => {
    expect(after(5, line({}, ['belt-1'], ['belt-2']))).toBe('Everything keeps up. [Parts in] could bring more.');
    expect(after(5, line({}, ['belt-1'], ['station-1', { time: 1, bad: 4 }], ['belt-2']))).toBe('Everything keeps up. [Parts in] could bring more.');
    expect(after(5, [...line({}, ['belt-1']), ...chain(at(0, 5), ['infeed-2'], ['belt-2'], ['outfeed-2'])])).toBe('Everything keeps up. More parts could come in.');
    expect(after(8, milling(20, 2, 60))).toBe('Everything keeps up. [Parts in] could bring more.');
  });

  it('is Parts in itself where the belts are quicker, and never something parts can’t wait for', () => {
    const items = but(line({ every: 1 }, ['belt-1', { speed: 0.6 }]), 'outfeed-1', { speed: 0.6 });
    expect(heard(1, items)).toEqual(['The first part is on its way.', 'The first part is out.', '[Parts in] sets the pace: 1.7 s a part.']);
  });

  it('is still told from the pace of another line that has only just run dry', () => {
    const more = [item('pallet-1', 0, 12, 0, { cartons: 1 }), item('operator-5', 1, 10, 0, { from: 'pallet-1', to: 'belt-9' }), ...chain(at(2, 10), ['belt-9'], ['outfeed-9'])], plant = go(new Plant(site(...milling(45), ...more)), 4);
    expect(plant.on('pallet-1').length).toBe(0);
    expect(said(plant)).toBe('[CNC mill] sets the pace of its line: 53 s a part. [Parts in] waits for it.');
    // After ten minutes nothing is left of it.
    expect(said(go(plant, 14))).toBe('[CNC mill] sets the pace: 53 s a part. [Parts in] waits for it.');
  });

  it('never names the first of two who is a little quicker, however long it takes to tell', () => {
    const names = heard(20, benches(20, 23)).filter((words) => words.includes('sets the pace')).map((words) => words.split(' sets')[0]);
    expect(new Set(names)).toEqual(new Set(['[Operator 2]']));
  });

  it('names nobody any more once a belt after them is full', () => {
    const plant = go(new Plant(site(...benches(5, 10))), 6);
    expect(said(plant)).toContain('[Operator 2] sets the pace: 18 s a part.');
    plant.refit(site(...benches(5, 10, { hold: true })));
    // The belt has room for four, which they still bring.
    expect(said(go(plant, 2.5))).toMatch(/^Parts wait/);
    expect(said(go(plant, 2.5))).toBe('Parts wait at the end of [Belt 3].');
  });

  it('says so soon after what held it up is put right', () => {
    const plant = go(new Plant(site(...milling(45))), 12);
    expect(said(plant)).toContain('[CNC mill] sets the pace');
    plant.refit(site(...milling(1, 0.5, 20)));
    expect(said(go(plant, 3))).toContain('Everything keeps up.');
  });
});

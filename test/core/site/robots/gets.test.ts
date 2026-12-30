/** How much of what there is to do to each car gets done from where robots stand. */
import { expect, it } from 'vitest';
import type { AtLine } from '@/core/site/robots/line/at-line';
import type { Plant } from '@/core/site/run/plant';
import { type Worker, runs, staffed } from '../../../support/site/arms';
import { PAINT } from '../../../support/site/holder';
import { chain, item } from '../../../support/site/made';

const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'welded' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const PANELS = item('hangers-1', X - 0.4, 4, -Math.PI / 2, { brings: 'left' }), on = 'station-1';
const OTHERS = item('hangers-2', X + 2, -4.5, Math.PI / 2, { brings: 'right' });
const beside = (side: number, arm: Worker['arm'], set = {}, x = 0): Worker => ({ at: { x: X + x, y: side, yaw: (-Math.sign(side) * Math.PI) / 2 }, set: { on, ...set }, arm: { up: 0.6, ...arm } });
const fitter = (arm: Worker['arm'] = {}) => beside(2.2, { big: 'cups', ...arm }, { from: 'hangers-1' }, 1.8);

/** Once each robot knows what it gets to. */
function known(...workers: Worker[]): Plant {
  const plant = staffed([...LINE, PANELS, OTHERS], ...workers), keys = plant.layout.site.robots!.map((r) => r.key);
  while (plant.time < 60 && !keys.every((key) => (plant.team.worker(key) as AtLine).gets)) runs(plant, 0.1);
  return plant;
}

it('is told for each thing they do, of all the spots, strokes or panels that fall to them', () => {
  expect(known(beside(2.5, { big: true }), beside(-2.5, { big: true })).team.gets(on)).toEqual([{ does: 'weld', share: 1, of: 80 }]);
  const all = known(fitter(), beside(2.5, { big: true }), beside(-2.5, { big: true, covers: PAINT })).team.gets(on);
  expect(all.map(({ does, of }) => [does, of])).toEqual([['weld', 80], ['fit', 3], ['paint', 52]]);
  expect(all.every(({ share }) => share > 0 && share <= 1)).toBe(true);
});

it('is less where one stands on one side only', () => {
  const [{ share, of }] = known(beside(2.5, { big: true })).team.gets(on);
  expect([of, share > 0.3, share < 0.8]).toEqual([80, true, true]);
});

it('says what is lacking only where another place wouldn’t help: a tool first, and that nobody can lift the rest where that is so for all of them', () => {
  const lacks = (...all: Worker[]) => known(...all).team.gets(on).map((g) => g.lacks), right = (arm: Worker['arm'], x: number) => beside(-2.2, { big: 'cups', ...arm }, { from: 'hangers-2' }, x);
  const weak = fitter({ lifts: 5 }), far = right({}, 6);
  expect([lacks(fitter()), lacks(weak), lacks(far), lacks(weak, far), lacks(far, weak), lacks(weak, right({ lifts: 5 }, 0))]).toEqual([[undefined], ['strength'], [undefined], [undefined], [undefined], ['strength']]);
  expect(lacks(weak, right({ big: 'jaws' }, 0))).toEqual(['cups']);
});

it('isn’t known before all of them have looked, nor where one can’t work there', () => {
  const plant = staffed([...LINE, PANELS], fitter(), beside(-2.5, { big: true }));
  expect(plant.team.gets(on)).toEqual([]);
  expect(known(beside(2.5, { big: true }), beside(-2.5, { big: true })).team.gets('linestart-1')).toEqual([]);
  const other = known(beside(2.5, { big: true }), beside(-2.5, { big: true }));
  other.team.dismiss('r2', 'Has no tool to work with');
  expect(other.team.gets(on)).toEqual([]);
});

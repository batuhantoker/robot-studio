/** Units that go on with something left out, which only shows while a line runs. */
import { expect, it } from 'vitest';
import { left } from '@/core/site/check/left';
import { type Worker, runs, staffed } from '../../../support/site/arms';
import { told } from '../../../support/site/checks';
import { chain, item } from '../../../support/site/made';

const LINE = chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { what: 'roof' }], ['station-1'], ['lineend-1']), { x } = LINE[1].at;
const welder = (side: number, y = 2.5): Worker => ({ at: { x, y: y * side, yaw: (-side * Math.PI) / 2 }, set: { on: 'station-1' }, arm: { big: true, up: 0.6 } });
const all = (seconds: number, ...workers: Worker[]) => { const plant = staffed(LINE, ...workers); runs(plant, seconds); return left(plant).map((p) => ({ ...p, words: told(plant.layout, p) })); };

it('is told once it is known, with the place where robots may get to more', () => {
  expect(all(0.1, welder(1))).toEqual([]);
  expect(all(20, welder(1))).toEqual([{ id: 'left:station-1', level: 'care', words: expect.stringMatching(/^Only \d\d% of a car on Station gets welded\.$/), eases: 'station-1' }]);
  expect(all(20, welder(1), welder(-1))).toEqual([]);
});

it('is told of what is left out the most, where several do different things', () => {
  const items = [...LINE.map((i) => (i.id === 'linestart-1' ? { ...i, set: { what: 'welded' } } : i)), item('hangers-1', x - 0.4, 4.6, -Math.PI / 2, { brings: 'left' })], fitter: Worker = { at: { x: x + 1.8, y: 2.8, yaw: -Math.PI / 2 }, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } }, plant = staffed(items, welder(-1, 3), fitter);
  runs(plant, 40);
  const gets = plant.team.gets('station-1'), [worst, other] = [...gets].sort((a, b) => a.share - b.share);
  expect([gets.length, worst.does, worst.share < other.share, other.share < 1]).toEqual([2, 'fit', true, true]);
  expect(left(plant).map((p) => told(plant.layout, p))).toEqual([`Only ${3 * worst.share} of 3 pieces get onto a car on Station.`]);
});

it('says nothing where it takes another tool, as no other place helps then', () => {
  const plant = staffed([...LINE, item('hangers-1', x - 0.4, 4, -Math.PI / 2, { brings: 'left' })], { at: { x: x + 2, y: 2.2, yaw: -Math.PI / 2 }, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'jaws', up: 0.6 } });
  runs(plant, 20);
  expect([plant.team.gets('station-1')[0].lacks, left(plant)]).toEqual(['cups', []]);
});

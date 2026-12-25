/** With the conveyors and machines as they are, which say that they run while they creep along behind others. */
import { expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { away, feed, runs, staffed } from '../../../../support/site/arms';
import { site } from '../../../../support/site/made';
import { go, joining, line, said, sorting } from '../../../../support/site/stages/shops';

const after = (minutes: number, items: Item[]) => said(go(new Plant(site(...items)), minutes));
/** A part every second goes through an inspection that turns down so many of a hundred. */
const checks = (bad: number, speed: number) => line({ every: 1 }, ['belt-1'], ['inspection-1', { bad }], ['belt-2', { speed }]);
const paces = (name: string, every: string) => `[${name}] sets the pace: ${every} a part. [Parts in] waits for it.`;

it.each([
  ['a slow belt behind an inspection', checks(5, 0.15), paces('Belt 2', '3.6 s')],
  ['a slow belt, though every fifth part is turned down before it', checks(20, 0.1), paces('Belt 2', '5.8 s')],
  ['the same, where those have a line of their own', sorting(checks(20, 0.1), true, 'inspection-1'), paces('Belt 2', '5.6 s')],
  ['an inspection that turns down so many that the belts hardly fill', checks(40, 0.3), paces('Inspection', '2.7 s')],
  ['a carton sealer', line({ every: 1 }, ['belt-1'], ['sealer-1'], ['belt-2']), paces('Carton sealer', '4.1 s')],
])('names %s', (_, items, words) => {
  expect(after(8, items)).toBe(words);
});

it('names none where the inspection and the belt behind it are about as slow', () => {
  expect(after(12, checks(5, 0.25))).toBe('The line is full. [Parts in] waits for room.');
});

it.each([['inspection-1', 0.15], ['inspection-1', 0.2], ['sealer-1', 0.1], ['sealer-1', 0.12]])('doesn’t name %s, which creeps along before a merge: the belt after that runs at %d m/s', (kind, speed) => {
  expect(after(8, joining(line({ every: 1 }, ['belt-1'], [kind], ['belt-2'], ['merge-1'], ['belt-3', { speed }]), 60))).not.toContain('sets the pace');
});

it('keeps to one sentence where a line creeps along', () => {
  const plant = go(new Plant(site(...joining(line({ every: 2 }, ['belt-1'], ['inspection-1'], ['merge-1'], ['belt-3', { speed: 0.1 }]), 30))), 10);
  expect(new Set(Array.from({ length: 120 }, () => said(go(plant, 1 / 12))))).toEqual(new Set(['Parts wait in front of [Merge].']));
});

it('names a robot that gets less done than comes in, and what has to wait for it', () => {
  const works = (every: number) => said(runs(staffed([...feed(every), ...away(2, 0.35, 0)], { at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2' } }), 420));
  expect(works(2)).toMatch(/^\[main\] sets the pace: \d\.\d s a part\. \[Parts in\] waits for it\.$/);
  expect(works(12)).toBe('Everything keeps up. [Parts in] could bring more.');
});

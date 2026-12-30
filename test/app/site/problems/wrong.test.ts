import { deskOf, thing } from '../../../support/site/desk';
import { describe, expect, it, vi } from 'vitest';
import { Wrong } from '@/app/site/problems/wrong';
import type { Problem } from '@/core/site/check/problem';
import { moved } from '@/core/site/edit/change';
import { told } from '../../../support/site/checks';
import { chain, item } from '../../../support/site/made';

const apart = () => [item('bench-1', 0, 5), item('bench-2', 4, 5)], into = { 'bench-2': { x: 0.5, y: 5, yaw: 0 } };

function watched(items = apart(), touching: () => Problem[] = () => []) {
  const { store, site } = deskOf(items), hand = { busy: false }, wrong = new Wrong(site, () => hand.busy, touching);
  const at = (ms: number) => wrong.look(ms).map((p) => told(site.plant.layout, p));
  const move = (to: Parameters<typeof moved>[1]) => site.change(moved(store.state.site, to));
  return { store, site, hand, wrong, at, move };
}

describe('what is wrong with the stage', () => {
  it('is told once it has stayed for a moment, about what was moved last', () => {
    const { at, move } = watched();
    expect(at(0)).toEqual([]);
    move(into);
    expect([at(100), at(350)]).toEqual([[], []]);
    expect(at(450)).toEqual(['Workbench 2 stands in Workbench. [Move it out]']);
    move({ 'bench-2': { x: 4, y: 5, yaw: 0 } });
    expect(at(500)).toEqual([]);
  });

  it('waits until what is in hand has been let go', () => {
    const { at, move, hand } = watched();
    at(0);
    hand.busy = true;
    move(into);
    expect([at(100), at(5000)]).toEqual([[], []]);
    hand.busy = false;
    expect(at(5100)).toEqual([]);
    expect(at(5400)).toHaveLength(1);
    hand.busy = true;
    expect(at(5500)).toHaveLength(1);
  });

  it('is put right in one step, which can be taken back', () => {
    const { store, site, at, move, wrong } = watched();
    at(0);
    move(into);
    at(100);
    const [problem] = wrong.look(500), better = wrong.mend(problem)!;
    site.change(better);
    expect(at(600)).toEqual([]);
    expect(thing(store.state.site, 'bench-1').at).toEqual({ x: 0, y: 5, yaw: 0 });
    expect(wrong.mend(problem)).toBeNull();
    site.undo();
    expect(at(700)).toEqual([]);
    expect(at(1100)).toHaveLength(1);
  });

  it('tells later what is left out of units at a line, unless something else is wrong there', () => {
    const { site, at, move } = watched([...chain({ x: 0, y: 5, yaw: 0 }, ['station-1'], ['station-2']), item('bench-1', 3, 9)]), LEFT = 'Only 90% of a car on Station gets welded.';
    vi.spyOn(site.plant.team, 'gets').mockImplementation((on) => (on === 'station-1' ? [{ does: 'weld', share: 0.9, of: 80 }] : []));
    expect([at(0), at(2900), at(3100)]).toEqual([[], [], [LEFT]]);
    move({ 'bench-1': { x: 3, y: 5, yaw: 0 } });
    at(3200);
    expect(at(3600)).toEqual([expect.stringMatching(/^Workbench stands in Station\./), LEFT]);
  });

  it('counts only one thing against what can’t get on, and later', () => {
    const { site, at } = watched(chain({ x: 0, y: 5, yaw: 0 }, ['infeed-1', { what: 'tote', width: 0.6, every: 2 }], ['curve-1', { width: 0.3 }], ['belt-1']));
    for (let i = 0; i < 10; i++) site.plant.advance(2);
    expect([at(0), at(1000), at(2900)]).toEqual([[], [], []]);
    expect(at(3100)).toEqual(['Curve is too narrow for a tote.']);
  });

  it('puts right what only shows while it runs in one step, too', () => {
    const { store, site, at, wrong } = watched([item('pallet-1', 0, 0, 0, { cartons: 1 })]);
    site.plant.on('pallet-1').forEach((g) => site.plant.drop(g));
    site.plant.advance(1);
    at(0);
    expect(at(3100)).toEqual(['Pallet is empty, and nobody brings the next one. [Add a truck and a dock]']);
    site.change(wrong.mend(wrong.look(3200)[0])!);
    expect(store.state.site.items.map((i) => i.kind)).toEqual(['pallet', 'dock', 'truck']);
    site.plant.advance(1);
    expect(at(3300)).toEqual([]);
    site.undo();
    expect(store.state.site.items).toHaveLength(1);
  });

  it('begins with what robots run into', () => {
    const touch: Problem = { id: 'touch:main', level: 'wrong', words: [{ id: 'main' }, ' touches ', { id: 'bench-1' }, '.'] };
    const { at, move } = watched(apart(), () => [touch]);
    move(into);
    at(0);
    expect(at(400)).toEqual(['main touches Workbench.', expect.stringContaining('stands in')]);
  });
});

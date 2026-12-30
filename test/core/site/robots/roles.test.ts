/** Who does what where: by the tool a robot wears, and by what it is set to work on. */
import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { layout } from '@/core/site/layout';
import { Finisher } from '@/core/site/robots/cover/finisher';
import { Fitter } from '@/core/site/robots/line/fit/fitter';
import { Welder } from '@/core/site/robots/line/seams/welder';
import { doesAt } from '@/core/site/robots/roles';
import { Worker } from '@/core/site/robots/work/worker';
import type { Settings } from '@/core/site/types';
import { type Worker as One, armAt, staffed } from '../../../support/site/arms';
import { SAND } from '../../../support/site/holder';
import { item, site } from '../../../support/site/made';

const THINGS = [item('holder-1', 0, 0), item('carline-1', 0, 8), item('bench-1', 0, -8), item('hangers-1', 0, 14)], { items } = layout(site(...THINGS)), WELD = { does: 'weld' } as const, FIT = { does: 'fit' } as const;
const at = (y: number, set: Settings, arm: One['arm']): One => ({ at: { x: 0.9, y, yaw: Math.PI }, set, arm });

describe('what a tool is for', () => {
  it('hangs on what stands there', () => {
    const does = (on?: string) => [SAND, WELD, FIT, null].map((wears) => doesAt({ items } as never, on, wears));
    expect(does('holder-1')).toEqual(['sand', null, null, null]);
    expect(does('carline-1')).toEqual([null, 'weld', 'fit', null]);
    expect([does('gone'), does()]).toEqual([[null, null, null, null], [null, null, null, null]]);
  });
});

describe('a robot', () => {
  it('is another sort of worker with each tool', () => {
    const plant = staffed(THINGS, at(0, { on: 'holder-1' }, { covers: SAND }), at(-8, { from: 'bench-1' }, {}), at(8, { on: 'carline-1' }, { big: true }), at(9, { on: 'carline-1', from: 'hangers-1' }, { big: 'cups' }));
    expect(['main', 'r2', 'r3', 'r4'].map((key) => plant.team.worker(key)!.constructor)).toEqual([Finisher, Worker, Welder, Fitter]);
  });

  it('is taken off its work where that no longer suits its tool, and put to it again', () => {
    const plant = staffed(THINGS, at(0, { on: 'holder-1' }, { covers: SAND }));
    plant.refit(adjusted(plant.layout, 'main', { on: 'carline-1' }));
    expect([plant.team.worker('main'), plant.team.says('main')]).toEqual([undefined, { state: 'blocked', text: 'Its tool has nothing to do there' }]);
    expect([plant.team.crew('carline-1'), plant.team.has('main')]).toEqual([[], true]);
    plant.refit(adjusted(plant.layout, 'main', { on: 'holder-1' }));
    expect(plant.team.worker('main')).toBeInstanceOf(Finisher);
  });

  it('stays where it stands when only its job is another one', () => {
    const plant = staffed(THINGS, at(0, { on: 'carline-1' }, { covers: SAND })), { team } = plant, arm = armAt({ x: 0.9, y: 0, yaw: Math.PI }, { covers: SAND }), stood = arm.ready.map((v) => v + 0.2);
    team.seat('main', arm, stood, true);
    expect(team.worker('main')).toBeUndefined();
    plant.refit(adjusted(plant.layout, 'main', { on: 'holder-1' }));
    expect(team.worker('main')!.q).toEqual(stood);
  });

  it('says what it lacks where panels come from, or are to go', () => {
    const says = (set: Settings, arm: One['arm']) => staffed(THINGS, at(9, set, arm)).team.says('main')!.text;
    expect(says({ from: 'hangers-1', on: 'carline-1' }, {})).toBe('Its tool can’t hold panels');
    expect(says({ from: 'hangers-1', to: 'bench-1' }, { big: 'cups' })).toBe('Has no car line to put the panels on');
    expect(says({ from: 'bench-1', on: 'carline-1' }, {})).toBe('Its tool has nothing to do there');
  });
});

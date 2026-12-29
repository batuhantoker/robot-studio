/** Who does what where: by the tool a robot wears, and by what it is set to work on. */
import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { layout } from '@/core/site/layout';
import { Welder } from '@/core/site/robots/car/seams/welder';
import { Finisher } from '@/core/site/robots/cover/finisher';
import { doesAt } from '@/core/site/robots/roles';
import { Worker } from '@/core/site/robots/work/worker';
import type { Settings } from '@/core/site/types';
import { type Worker as One, staffed } from '../../../support/site/arms';
import { SAND } from '../../../support/site/holder';
import { item, site } from '../../../support/site/made';

const THINGS = [item('holder-1', 0, 0), item('carline-1', 0, 8), item('bench-1', 0, -8)], { items } = layout(site(...THINGS)), WELD = { does: 'weld' } as const;
const at = (y: number, set: Settings, arm: One['arm']): One => ({ at: { x: 0.9, y, yaw: Math.PI }, set, arm });

describe('what a tool is for', () => {
  it('hangs on what stands there', () => {
    const does = (on?: string) => [SAND, WELD, null].map((wears) => doesAt({ items } as never, on, wears));
    expect(does('holder-1')).toEqual(['sand', null, null]);
    expect(does('carline-1')).toEqual([null, 'weld', null]);
    expect([does('gone'), does()]).toEqual([[null, null, null], [null, null, null]]);
  });
});

describe('a robot', () => {
  it('is another sort of worker with each tool', () => {
    const plant = staffed(THINGS, at(0, { on: 'holder-1' }, { covers: SAND }), at(-8, { from: 'bench-1' }, {}), at(8, { on: 'carline-1' }, { big: true }));
    expect(['main', 'r2', 'r3'].map((key) => plant.team.worker(key)!.constructor)).toEqual([Finisher, Worker, Welder]);
  });

  it('is taken off its work where that no longer suits its tool, and put to it again', () => {
    const plant = staffed(THINGS, at(0, { on: 'holder-1' }, { covers: SAND }));
    plant.refit(adjusted(plant.layout, 'main', { on: 'carline-1' }));
    expect([plant.team.worker('main'), plant.team.says('main')]).toEqual([undefined, { state: 'blocked', text: 'Its tool has nothing to do there' }]);
    expect([plant.team.crew('carline-1'), plant.team.has('main')]).toEqual([[], true]);
    plant.refit(adjusted(plant.layout, 'main', { on: 'holder-1' }));
    expect(plant.team.worker('main')).toBeInstanceOf(Finisher);
  });
});

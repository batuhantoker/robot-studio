import { describe, expect, it } from 'vitest';
import { type GoodId, newGood } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import { refusal } from '@/core/site/people/jobs/suits';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

/** Why a good like that one can never be put on something, as somebody would say it. */
function asked(id: string, what: GoodId, set: Settings = {}, done: string[] = []): string {
  const plant = new Plant(site(item(id, 0, 0, 0, set), item('carrier-1', 5)));
  return refusal(plant.turn('carrier-1')!, id, [{ ...newGood(what, 'good-1'), done }]);
}

describe('what somebody can’t put down somewhere', () => {
  it('is what the thing has no place for', () => {
    expect([asked('rollers-1', 'bar'), asked('mill-1', 'carton'), asked('shelf-2', 'blank', { type: 'flow' })]).toEqual(['Can’t put a round bar on Rollers', 'Can’t put a carton in CNC mill', 'Can’t put a metal block on Shelf 2']);
  });

  it('is anything where nothing can be put by hand', () => {
    for (const [id, set] of [['slope-1', {}], ['merge-1', {}], ['split-1', {}], ['sealer-1', {}], ['inspection-1', {}], ['cabinet-1', { type: 'doors' }], ['rack-1', { filled: 0 }]] as const) {
      for (const what of Object.keys(GOODS) as GoodId[]) expect([id, what, asked(id, what, set)]).toEqual([id, what, expect.stringMatching(/^Can’t put a .* (on|in) /)]);
    }
  });

  it('is what a lamp or a back panel leaves no room for on an empty bench', () => {
    expect([asked('bench-1', 'tote', { length: 2.8, depth: 0.65, panel: true }), asked('bench-1', 'tote', { length: 2.8, depth: 0.65, panel: false, lamp: false })]).toEqual(['Can’t put a tote on Workbench', '']);
  });

  it('isn’t what only has no room now', () => {
    expect([asked('belt-1', 'tote'), asked('pallet-1', 'carton'), asked('rack-1', 'carton'), asked('bench-1', 'bar'), asked('mill-1', 'blank'), asked('press-1', 'blank')]).toEqual(['', '', '', '', '', '']);
  });

  it('is a part a machine has worked on, or one like it', () => {
    expect([asked('press-1', 'blank', {}, ['pressed']), asked('press-1', 'blank', {}, ['milled']), asked('mill-1', 'blank', {}, ['milled'])]).toEqual(['Can’t put a finished part in Press', 'Can’t put a finished part in Press', 'Can’t put a finished part in CNC mill']);
    expect(asked('mill-1', 'blank', {}, ['pressed'])).toBe('');
  });
});

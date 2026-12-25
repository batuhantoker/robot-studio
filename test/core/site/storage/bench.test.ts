import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';
import { fill, meet } from './handling';

const ID = 'bench-1', ALL = { panel: true, lamp: true, vice: true };
const partsOf = (set: Settings) => [...new Set(layout(site(item(ID, 0, 0, 0, set))).items.get(ID)!.solids.map((s) => s.part))];

describe('a workbench', () => {
  it('has drawers where there is room for them, and what is switched on', () => {
    expect([partsOf({}), partsOf({ length: 1 }), partsOf(ALL)]).toEqual([['top', 'shelf', 'leg', 'drawers'], ['top', 'shelf', 'leg'], ['top', 'shelf', 'leg', 'drawers', 'panel', 'lamp', 'vice']]);
  });

  it('has goods laid on it beside the vice, the lamp and the panel, never in them', () => {
    const room = (set: Settings) => {
      const plant = new Plant(site(item(ID, 2, 1, 1.1, set))), { length } = fill(plant, ID, 'blank');
      expect(meet(plant, ID)).toEqual([]);
      return length;
    };
    for (const [length, depth] of [[1.5, 0.75], [0.6, 0.4], [3, 1.2]]) {
      const [bare, more] = [room({ length, depth }), room({ length, depth, ...ALL })];
      expect([length, more > 0, more < bare]).toEqual([length, true, true]);
    }
  });
});

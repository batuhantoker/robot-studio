/** How else a place of a line can be set where robots don't get to all of a unit: all of it settings that there are. */
import { describe, expect, it } from 'vitest';
import { kindOf, made } from '@/core/site/kinds';
import type { Settings } from '@/core/site/types';
import { item } from '../../../../support/site/made';

const place = kindOf('station')!, of = (set: Settings) => made(place, item('station-1', 0, 0, 0, set)), eases = (set: Settings = {}) => place.eases!(of(set));

describe('a place of a line', () => {
  it('can be longer, and then let units stop twice, a half of them apart at the most', () => {
    expect(eases()).toEqual([{ length: 7 }, { length: 8 }, { stops: '2', apart: 2 }, { stops: '2', apart: 1.4 }, { stops: '2', apart: 0.8 }]);
  });

  it('is never longer than there are places', () => {
    expect(eases({ length: 13 })).toEqual([{ length: 14 }, ...eases().slice(2)]);
  });

  it('has its two stops elsewhere before it gets longer, as that takes no time, and never a third one', () => {
    expect(eases({ stops: '2', apart: 1 })).toEqual([...eases().slice(2), { length: 7 }, { length: 8 }]);
    expect(eases({ length: 14, stops: '2', apart: 1.4 })).toEqual([{ stops: '2', apart: 2 }, { stops: '2', apart: 0.8 }]);
  });

  it('goes by how long what is built there is, and stops for a small one no nearer than it can', () => {
    expect(eases({ product: 'cabinet' }).slice(2)).toEqual([{ stops: '2', apart: 0.5 }]);
  });

  it('really has these settings', () => {
    for (const product of ['car', 'cabinet']) for (const set of eases({ product })) expect(of({ product, ...set }).set).toMatchObject(set);
  });
});

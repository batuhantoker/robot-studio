/** When a body can be welded, and when it is. */
import { describe, expect, it } from 'vitest';
import type { Good } from '@/core/site/goods';
import { craftOf } from '@/core/site/line/crafts/all';
import { CAR } from '@/core/site/products/car/car';
import { weldSpots } from '@/core/site/products/car/joints/spots';
import type { Step } from '@/core/site/products/car/steps';
import { upTo } from '@/core/site/products/steps';

const WELD = craftOf(CAR, 'weld');
const car = (step: Step): Good => ({ id: 'g1', what: 'car', size: [4, 1.7, 1.4], mass: 200, done: upTo(CAR, step), on: 'carline-1', by: null, at: { x: 0, y: 0, z: 0, yaw: 0 } });
const wanted = (c: Good): string[] => weldSpots().flatMap((s, i) => (WELD.wants(c, i) ? [s.id.replace(/-(left|right)-\d+$/, '')] : []));

describe('welding a body', () => {
  it('joins panels that are both on already', () => {
    expect(wanted(car('floor'))).toEqual([]);
    expect(new Set(wanted(car('side-left')))).not.toContain('roof');
    expect(wanted(car('side-left')).length).toBeLessThan(40);
    expect(wanted(car('roof')).length).toBe(80);
  });

  it('can’t be done once doors keep the guns out, and not twice', () => {
    expect(wanted(car('welded'))).toEqual([]);
    const late = car('roof');
    late.done.push('door-front-left');
    expect(wanted(late)).toEqual([]);
  });

  it('goes spot by spot, and the car knows how far it is until it has them all', () => {
    const one = car('roof');
    WELD.did(one, 3);
    WELD.did(one, 3);
    expect([one.begun, WELD.wants(one, 3), WELD.wants(one, 4), one.done.includes('welded')]).toEqual([{ spots: [3] }, false, true, false]);
    weldSpots().forEach((_, i) => WELD.did(one, i));
    expect([one.begun, one.done]).toEqual([undefined, upTo(CAR, 'welded')]);
  });

  it('takes longer where it goes over to another seam', () => {
    expect([WELD.seam(0), WELD.seam(11), WELD.seam(12)]).toEqual(['sill-left', 'sill-left', 'arch-left']);
    expect(WELD.time(12, 1)).toBeGreaterThan(2 * WELD.time(11, 1));
    expect(WELD.at[5]).toEqual(weldSpots()[5].p);
  });

  it('says why cars want none of it', () => {
    const shut = car('roof');
    shut.done.push('door-front-left');
    expect([car('floor'), shut, car('welded')].map((c) => WELD.lacks(c, []))).toEqual(['Cars have no sides yet', 'Cars have their doors on already', 'Cars are welded already']);
  });
});

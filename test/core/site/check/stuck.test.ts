import { describe, expect, it } from 'vitest';
import { stuck } from '@/core/site/check/stuck';
import { lost } from '@/core/site/robots/work/errand';
import type { Say } from '@/core/site/run/behaviour';
import { Plant } from '@/core/site/run/plant';
import { told } from '../../../support/site/checks';
import { chain, item, site } from '../../../support/site/made';

const saying = (id: string, text: string, more: Partial<Say> = {}, ...others: string[]) => {
  const { layout } = new Plant(site(item(id), ...others.map((o, i) => item(o, 3 + 3 * i)))), plant = { layout, says: (of: string): Say | null => (of === id ? { state: 'blocked', text, wrong: true, ...more } : null) };
  return stuck(plant).map((p) => told(layout, p));
};

describe('what only shows while a stage runs', () => {
  it('goes on from a name as people would say it', () => {
    expect(saying('curve-1', 'Too narrow for a tote')).toEqual(['Curve is too narrow for a tote.']);
    expect(saying('curve-2', 'A carton hangs too far over the edge')).toEqual(['Curve 2: A carton hangs too far over the edge.']);
    expect(saying('gate-1', 'Has no motor')).toEqual(['Gate has no motor.']);
  });

  it('is only what can’t go on by itself', () => {
    expect(saying('belt-1', 'Parts wait at the end', { wrong: undefined })).toEqual([]);
    expect(saying('belt-1', 'Runs', { state: 'works' })).toEqual([]);
  });

  it('is also what keeps a robot from its job, with the thing that is about', () => {
    const at = { x: 0, y: 0, yaw: 0 }, { layout } = new Plant({ ...site(item('belt-1', 3), item('belt-2', 6)), robots: [{ key: 'main', at, set: { from: 'belt-1', to: 'belt-2' } }, { key: 'r2', at }] });
    const says = (text: string, state: Say['state'] = 'blocked') => stuck({ layout, says: (id: string): Say | null => (id === 'main' ? { state, text } : null) }), [far] = says('Can’t reach Belt 2');
    expect(told(layout, far)).toBe('main can’t reach Belt 2. [Show it]');
    expect(far.shows).toEqual(expect.arrayContaining(['main', 'belt-2']));
    expect(told(layout, says('Finds no way from Belt to Belt 2')[0])).toBe('main finds no way from Belt to Belt 2. [Show it]');
    expect(says('Waits for Belt', 'waits')).toEqual([]);
    expect([far.seeks, stuck({ layout, says: (id: string) => (id === 'main' ? lost('Can’t reach Belt 2') : null) })[0].seeks]).toEqual([undefined, 'main']);
  });

  it('comes from a line with goods that are too wide', () => {
    const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { what: 'tote', width: 0.6, every: 2 }], ['curve-1', { width: 0.3 }], ['belt-1'])));
    for (let i = 0; i < 10; i++) plant.advance(2);
    expect(stuck(plant).map((p) => told(plant.layout, p))).toEqual(['Curve is too narrow for a tote.']);
  });
});

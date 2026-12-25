import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { flat } from '@/core/site/frames';
import { Plant } from '@/core/site/run/plant';
import { doingOf, sizeOf, statusOf } from '@/ui/site/picked/status';
import { chain, item, site } from '../../../support/site';

const plant = (...items: Parameters<typeof site>) => new Plant(site(...items));

describe('the small line under a name', () => {
  it('counts the whole line a conveyor stands in, from wherever it is asked', () => {
    const p = plant(...chain(flat(), ['infeed-1'], ['belt-1'], ['belt-2']), item('belt-3', 0, 5));
    for (const id of ['infeed-1', 'belt-1', 'belt-2']) expect(statusOf(p, id)).toEqual({ text: 'In a line of 3.', line: ['infeed-1', 'belt-1', 'belt-2'] });
    expect(statusOf(p, 'belt-3').line).toBeUndefined();
  });

  it('says how a thing is doing, else what floor it takes', () => {
    const p = plant(item('gate-1'), item('bench-1', 5));
    expect(statusOf(p, 'gate-1')).toEqual(p.says('gate-1'));
    expect(statusOf(p, 'bench-1')).toEqual({ text: '1.5 × 0.75 m' });
    expect(statusOf(p, 'gone')).toEqual({ text: '' });
  });

  it('says of a robot what it does, and that it holds its pose when that is nothing', () => {
    expect(doingOf({ label: 'Pick and place', plays: true }, true)).toEqual({ text: 'Pick and place', state: 'works' });
    expect(doingOf({ label: 'Stage', plays: false }, true)).toEqual({ text: 'Holds its pose' });
    expect(doingOf({ label: 'Motion', plays: false }, false)).toEqual({ text: 'Motion' });
    expect(doingOf(null, false)).toEqual({ text: 'Holds its pose' });
  });
});

describe('the size of a thing', () => {
  const size = (id: string, set = {}, yaw = 0) => sizeOf(layout(site(item(id, 3, 4, yaw, set))).items.get(id)!);

  it('has its longer side first, however it is turned', () => {
    expect([size('bench-1'), size('bench-1', {}, 1), size('bench-1', { length: 0.8, depth: 0.9 })]).toEqual(['1.5 × 0.75 m', '1.5 × 0.75 m', '0.9 × 0.8 m']);
  });

  it('is one number for something round', () => {
    expect(size('bollard-1')).toMatch(/^0\.\d+ m across$/);
  });
});

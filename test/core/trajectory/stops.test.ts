import { describe, expect, it } from 'vitest';
import { quinticAt } from '@/core/trajectory/quintic/profile';
import { compile } from '@/core/trajectory/plan';
import { remap, reorder } from '@/core/trajectory/stops';
import { expectClose } from '../../support/fixtures';

const W = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]];

describe('stop list', () => {
  it('reorder keeps every item, and remap follows the moved selection', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    for (let from = 0; from < items.length; from++) {
      for (let to = 0; to < items.length; to++) {
        const out = reorder(items, from, to);
        expect(out[to]).toBe(items[from]);
        expect([...out].sort()).toEqual(items);
        for (let i = 0; i < items.length; i++) expect(out[remap(i, from, to)]).toBe(items[i]);
      }
    }
  });

  it('the playhead at a stop time sits exactly on that stop', () => {
    const duration = 7.3;
    const c = compile({ waypoints: W, duration });
    W.forEach((w, i) => {
      const t = c.arrive[i];
      expectClose(quinticAt(W, duration, t).q, w, 1e-12);
      expectClose(quinticAt(W, duration, t).qd, [0, 0], 1e-12);
      expect(c.segmentAt(t)).toBe(Math.min(i, W.length - 2));
    });
    expect(c.segmentAt(c.arrive[2] - 0.01)).toBe(1);
  });
});

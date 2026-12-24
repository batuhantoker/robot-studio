import { describe, expect, it } from 'vitest';
import { LIMITS, readSite } from '@/core/site/saved';
import type { Site } from '@/core/site/types';

const at = { x: 1, y: -2, yaw: 0.5 };

describe('a saved site', () => {
  it('comes back as it was', () => {
    const site: Site = { id: 'a1', name: 'Hall 3', items: [{ id: 'belt-4', kind: 'belt', at, set: { length: 3 }, name: 'Main line' }, { id: 'bench-1', kind: 'bench', at, set: {} }] };
    expect(readSite(JSON.parse(JSON.stringify(site)))).toEqual(site);
  });

  it('leaves out what it doesn’t know or can’t be', () => {
    const read = readSite({
      name: 7,
      items: [
        null, 'belt', { kind: 'teapot', at }, { kind: 'belt', at: { x: 'far', y: 0, yaw: 0 } }, { kind: 'belt', at: { x: 1e9, y: 0, yaw: 0 } }, { kind: 'constructor', at },
        { id: 'belt-1', kind: 'belt', at, set: { length: 1e6, speed: 'fast', extra: 1 }, path: [[0, 0], [1, 1]] },
        { id: 'belt-1', kind: 'belt', at }, { id: '<b>', kind: 'belt', at, set: [] },
      ],
    });
    expect(read).toEqual({
      id: 'stage', name: 'My stage',
      items: [{ id: 'belt-1', kind: 'belt', at, set: { length: 12 } }, { id: 'belt-2', kind: 'belt', at, set: {} }, { id: 'belt-3', kind: 'belt', at, set: {} }],
    });
  });

  it('is nothing when it isn’t a site, and never larger than a site can be', () => {
    for (const raw of [null, 3, 'x', [], {}, { items: {} }]) expect(readSite(raw)).toBeNull();
    expect(readSite({ items: Array.from({ length: 5000 }, () => ({ kind: 'bench', at })) })!.items.length).toBe(LIMITS.items);
  });
});

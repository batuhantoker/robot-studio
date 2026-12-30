/** Stages that were kept before things were called what they are now. */
import { describe, expect, it } from 'vitest';
import { inNewNames } from '@/core/site/file/older';
import { readSite } from '@/core/site/saved';

const at = { x: 1, y: 2, yaw: 0 };

describe('a stage from before', () => {
  it('opens with its line as it was, and the robots at it', () => {
    const kept = {
      id: 'a', name: 'carline-1',
      items: [
        { id: 'carsin-1', kind: 'carsin', at, set: { what: 'roof' } }, { id: 'carline-2', kind: 'carline', at, set: { car: 'roof', stops: '2' }, name: 'carsin' },
        { id: 'cartunnel-1', kind: 'cartunnel', at, set: { type: 'oven', car: 'primed' } }, { id: 'carsout-1', kind: 'carsout', at, set: {} },
      ],
      robots: [{ key: 'main', at, set: { on: 'carline-2' } }],
    };
    expect(readSite(kept)).toEqual({
      id: 'a', name: 'carline-1',
      items: [
        { id: 'linestart-1', kind: 'linestart', at, set: {} }, { id: 'station-2', kind: 'station', at, set: { first: 'roof', stops: '2' }, name: 'carsin' },
        { id: 'tunnel-1', kind: 'tunnel', at, set: { type: 'oven', first: 'primed' } }, { id: 'lineend-1', kind: 'lineend', at, set: {} },
      ],
      robots: [{ key: 'main', at, set: { on: 'station-2' } }],
    });
  });

  it('is read the same way from a file', () => {
    const file = { stage: 'cars', things: { 'carline-3': { place: [0, 1], car: 'welded' }, 'belt-1': null }, robots: { r2: { on: 'carline-3' } } };
    expect(inNewNames(file)).toEqual({ stage: 'cars', things: { 'station-3': { place: [0, 1], first: 'welded' }, 'belt-1': null }, robots: { r2: { on: 'station-3' } } });
  });

  it('keeps all else, however deep it is', () => {
    const now = { items: [{ id: 'station-1', kind: 'station', set: { first: 'roof', car: 1 } }, 'carline', 'mycarline-1', 'carline-x'], car: 7 };
    expect(inNewNames(now)).toEqual({ ...now, items: [now.items[0], 'station', 'mycarline-1', 'carline-x'] });
    const deep = JSON.parse(`${'['.repeat(1e4)}${']'.repeat(1e4)}`);
    expect(() => inNewNames(deep)).not.toThrow();
  });
});

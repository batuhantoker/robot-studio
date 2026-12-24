/** The room a base takes from the pick and place of the arm on it. */
import { describe, expect, it } from 'vitest';
import { type Mount, baseShape, covers, liftOver, meets, mountOf } from '@/app/controller/task/mount';
import type { TaskObject } from '@/core/task/types';
import { state } from '@/physics/runtime/arrays';
import { built, fromLibrary } from '../../../support/built';
import { pack } from '../../../support/pack';

/** A base of 1 × 0.6 m that stands 0.4 m high, and a cube of 6 cm. */
const deck: Mount = { outline: [[-0.5, -0.3], [0.5, -0.3], [0.5, 0.3], [-0.5, 0.3]], top: 0.4, sides: [0], behind: Math.PI };
const cube = { size: [0.06, 0.06, 0.06] } as TaskObject;

describe('a base in the way', () => {
  it('leaves no room for an object under it or right against it', () => {
    expect(covers(deck, [0, 0, 0], cube)).toBe(true);
    expect(covers(deck, [0.55, 0, 0], cube)).toBe(true);
    expect(covers(deck, [0.65, 0, 0], cube)).toBe(false);
    expect(covers(undefined, [0, 0, 0], cube)).toBe(false);
  });

  it('is met by what is carried into it, and not by what passes over', () => {
    expect(meets(deck, [0, 0, 0.42], cube)).toBe(true);
    expect(meets(deck, [0.7, 0, 0.1], cube)).toBe(false);
    // Carried this far above where it was set down on the floor, its underside clears the top.
    expect(meets(deck, [0, 0, liftOver(deck, 0, cube) + cube.size[2] * 1.5], cube)).toBe(false);
  });
});

describe.skipIf(!pack)('the base of a robot built from parts', () => {
  it('is measured as if it had no arm, however that is mounted, and worked from ahead of it first', async () => {
    const husky = await fromLibrary('armor-husky'), alone = baseShape(husky);
    for (const yaw of [0, Math.PI / 2]) {
      const s = await built('armor-husky', 'ur5e', 'parallel', yaw), { outline, top, sides } = mountOf(s, s.defaultFocus)!;
      expect(sides[0]).toBeCloseTo(0, 6);
      expect(top).toBeCloseTo(alone.top, 6);
      expect(outline.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)])).toEqual(alone.outline.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)]));
      s.dispose();
    }
    husky.dispose();
  });

  it('is measured without moving a simulation that runs on the model', async () => {
    const s = await built('armor-husky', 'ur5e', 'parallel'), k = s.limbs[s.defaultFocus].index[1];
    const moving = () => [state(s.handle.data).qpos[s.qposAdr[k]], state(s.handle.data).qvel[s.dofAdr[k]]];
    state(s.handle.data).qpos[s.qposAdr[k]] = s.home[k] + 0.3;
    state(s.handle.data).qvel[s.dofAdr[k]] = 1;
    mountOf(s, s.defaultFocus);
    expect(moving()).toEqual([s.home[k] + 0.3, 1]);
    s.dispose();
  });

  it('is nothing to an arm that stands on its own foot', async () => {
    const s = await fromLibrary('armor-ur5e', 'parallel');
    expect(mountOf(s, s.defaultFocus)).toBeUndefined();
    expect(baseShape(s).outline.length).toBeGreaterThan(2);
    s.dispose();
  });
});

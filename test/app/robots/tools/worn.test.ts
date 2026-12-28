/** Which tool a robot wears at its place on the stage, whichever sort of robot it is. */
import { afterEach, describe, expect, it } from 'vitest';
import { equipped, toolAt, wear, wornBy } from '@/app/robots/tools/fitted';
import type { RobotSession } from '@/app/robots/session';
import type { LibraryEntry } from '@/app/state/types';
import type { RobotSpec } from '@/core/robot/schema/types';

const ID = 'armor-ur10e', entry = (more: object) => ({ id: 'x', title: 'X', ...more }) as LibraryEntry;
const ARM = entry({ catalogId: ID }), drawn = (effector: string, more = {}) => entry({ spec: { effector, links: [], ...more } });
const SET = { tool: 'scanner' }, NONE = { tool: 'none' };

afterEach(() => wear(ID, null));

describe('the tool at a place', () => {
  it('is the one of the place, else what arms of the library like it wear, or the one an arm of the studio’s own is drawn with', () => {
    expect([toolAt(ARM), toolAt(ARM, SET), toolAt(drawn('suction')), toolAt(drawn('suction'), SET), toolAt(drawn('flange'), SET)]).toEqual([null, 'scanner', 'suction', 'scanner', 'scanner']);
    wear(ID, 'magnet');
    expect([toolAt(ARM), toolAt(ARM, SET), toolAt(ARM, NONE), toolAt(ARM, { tool: 'hammer' })]).toEqual(['magnet', 'scanner', null, 'magnet']);
    expect([toolAt(drawn('flange')), toolAt(drawn('suction'), NONE), toolAt(drawn('suction'), { tool: 'hammer' })]).toEqual([null, null, 'suction']);
  });

  it('can’t be another one where that is a part of the robot, or nothing goes on it', () => {
    const own = { catalogId: 'armor-unitree-z1', chainIndex: 0 }, all = [entry({ catalogId: 'x' }), entry({ build: {} }), drawn('flange', { design: { bare: true } }), { ...drawn('flange'), twin: { ...own, catalogId: 'x' } }];
    expect(all.map((e) => toolAt(e, SET))).toEqual([undefined, undefined, undefined, undefined]);
    for (const e of all) expect(equipped(e, SET)).toBe(e);
  });
});

describe('what is loaded for a place', () => {
  it('is the robot itself where it wears the same there, and always the same thing for one tool', () => {
    for (const e of [ARM, drawn('suction')]) {
      expect(equipped(e)).toBe(e);
      expect(equipped(e, SET)).not.toBe(e);
      expect(equipped(e, SET)).toBe(equipped(e, { ...SET, stand: 0.4 }));
    }
    expect([equipped(drawn('suction'), { tool: 'suction' }).spec!.effector, equipped(ARM, NONE)]).toEqual(['suction', ARM]);
  });

  it('has that tool, and leaves the robot in the library as it is', () => {
    const e = drawn('suction');
    expect([equipped(e, SET).spec!.effector, equipped(e, NONE).spec!.effector, e.spec!.effector]).toEqual(['scanner', 'flange', 'suction']);
    expect([equipped(ARM, SET).wears, ARM.wears]).toEqual(['scanner', undefined]);
  });
});

it('is told of a robot that has loaded', () => {
  const session = (spec: string | null, fitted: string | null) => ({ spec: spec && ({ effector: spec } as RobotSpec), fitted }) as RobotSession;
  expect([session('sander', null), session('flange', null), session(null, 'magnet'), session(null, null)].map(wornBy)).toEqual(['sander', null, 'magnet', null]);
});

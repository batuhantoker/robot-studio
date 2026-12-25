import { describe, expect, it } from 'vitest';
import { type RobotBuild, parseBuild } from '@/core/build/recipe';

const GOOD: RobotBuild = { base: 'armor-husky', arm: 'ur5e', tool: 'suction', at: { x: 0.1, y: -0.05, yaw: 1.5 }, load: 2.5 };
/** As it arrives from storage, a file or a link. */
const read = (raw: unknown) => parseBuild(JSON.parse(JSON.stringify(raw)));

describe('reading a build back', () => {
  it('returns what was saved', () => {
    expect(read(GOOD)).toEqual(GOOD);
    expect(read({ ...GOOD, tool: null, load: 0 })).toEqual({ ...GOOD, tool: null, load: 0 });
  });

  it('fills in what is missing: the middle of the deck, a bare flange, 1 kg', () => {
    expect(read({ base: 'a', arm: 'b' })).toEqual({ base: 'a', arm: 'b', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 });
    expect(read({ base: 'a', arm: 'b', at: { y: 0.2 } })?.at).toEqual({ x: 0, y: 0.2, yaw: 0 });
  });

  it('is null without a base and an arm to build from', () => {
    const { base, arm, ...rest } = GOOD;
    for (const raw of [{ ...rest, base }, { ...rest, arm }, { ...GOOD, base: '' }, { ...GOOD, arm: 7 }, { ...GOOD, base: ['armor-husky'] }, {}, [], [GOOD], 'ur5e', 7, true, null]) {
      expect(read(raw)).toBeNull();
    }
    expect(parseBuild(undefined)).toBeNull();
  });

  it('takes a flange, or a tool it does not know, as no tool', () => {
    for (const tool of ['flange', 'chainsaw', 'toString', 'constructor', '__proto__', '', 3, {}, ['suction'], true]) expect(read({ ...GOOD, tool })?.tool).toBeNull();
  });

  it('lets nothing but finite numbers through', () => {
    const odd = parseBuild({ ...GOOD, at: { x: NaN, y: Infinity, yaw: '1' }, load: -Infinity });
    expect(odd).toEqual({ ...GOOD, at: { x: 0, y: 0, yaw: 0 }, load: 1 });
    for (const at of [null, 5, 'middle', [0.1, 0.2]]) expect(read({ ...GOOD, at })?.at).toEqual({ x: 0, y: 0, yaw: 0 });
    expect(read({ ...GOOD, load: '5' })?.load).toBe(1);
    expect(read({ ...GOOD, load: -5 })?.load).toBe(0);
  });

  it('keeps the numbers within what a robot could be, and a turn within one round', () => {
    expect(read({ ...GOOD, at: { x: 1e308, y: -40, yaw: 0 }, load: 1e308 })).toEqual({ ...GOOD, at: { x: 2, y: -2, yaw: 0 }, load: 1000 });
    expect(read({ ...GOOD, at: { yaw: 1.5 * Math.PI } })?.at.yaw).toBeCloseTo(-Math.PI / 2, 12);
    expect(Math.abs(read({ ...GOOD, at: { yaw: -1e308 } })!.at.yaw)).toBeLessThanOrEqual(Math.PI);
  });

  it('remembers what the robot is for, when it is one of the purposes there are', () => {
    expect(read({ ...GOOD, purpose: 'sand' })).toEqual({ ...GOOD, purpose: 'sand' });
    for (const purpose of ['juggle', '', 3, null, 'constructor']) expect(read({ ...GOOD, purpose })).toEqual(GOOD);
  });

  it('keeps only what belongs to a build', () => {
    const raw = JSON.parse('{"base":"a","arm":"b","__proto__":{"load":99},"constructor":1,"html":"<script>","at":{"x":0.1,"z":4}}');
    const build = parseBuild(raw)!;
    expect(Object.keys(build).sort()).toEqual(['arm', 'at', 'base', 'load', 'tool']);
    expect(build.at).toEqual({ x: 0.1, y: 0, yaw: 0 });
    expect(build.load).toBe(1);
    expect(parseBuild(JSON.parse('{"__proto__":{"base":"a","arm":"b"}}'))).toBeNull();
  });
});

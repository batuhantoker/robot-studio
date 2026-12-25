/** Built robots in web addresses, as written and as anyone may have mangled them. */
import { describe, expect, it } from 'vitest';
import { buildQuery, plainName, readBuildQuery, recipeText } from '@/core/build/link';
import type { RobotBuild } from '@/core/build/recipe';

const build: RobotBuild = { base: 'armor-husky', arm: 'ur5e', tool: 'three_finger', at: { x: 0.105, y: -0.02, yaw: Math.PI / 2 }, load: 2.5 };
const plain: RobotBuild = { base: 'armor-husky', arm: 'ur5e', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 };
const read = (query: string) => readBuildQuery(new URLSearchParams(query));
const back = (b: RobotBuild) => read(`build=${recipeText(b)}`)!.build;

describe('a built robot in an address', () => {
  it('says only what differs from the plainest one', () => {
    expect(recipeText(build)).toBe('armor-husky.ur5e.three_finger.105.-20.90.2500');
    expect(recipeText(plain)).toBe('armor-husky.ur5e');
    expect(recipeText({ ...plain, tool: 'parallel' })).toBe('armor-husky.ur5e.parallel');
    expect(recipeText({ ...plain, at: { x: 0.05, y: 0, yaw: 0 } })).toBe('armor-husky.ur5e..50');
    expect(recipeText({ ...plain, load: 0 })).toBe('armor-husky.ur5e..0.0.0.0');
    expect(encodeURIComponent(recipeText(build))).toBe(recipeText(build));
  });

  it('comes back as it was', () => {
    for (const b of [plain, { ...plain, load: 0 }, { ...plain, tool: 'suction' as const }, { ...plain, at: { x: 0, y: 0.007, yaw: 0 } }]) expect(back(b)).toEqual(b);
    const { at, ...rest } = back(build);
    expect(rest).toEqual({ base: build.base, arm: build.arm, tool: build.tool, load: build.load });
    expect([at.x, at.y, at.yaw]).toEqual([0.105, -0.02, expect.closeTo(Math.PI / 2, 12)]);
  });

  it('keeps its text on every way through', () => {
    for (let i = 0; i < 200; i++) {
      const text = recipeText({ ...build, at: { x: Math.sin(i) / 3, y: Math.cos(3 * i) / 5, yaw: (i / 100 - 1) * Math.PI }, load: i / 7 });
      expect(recipeText(read(`build=${text}`)!.build)).toBe(text);
    }
  });

  it('has one text for one direction', () => {
    const facing = (degrees: number) => recipeText({ ...plain, at: { x: 0, y: 0, yaw: (degrees * Math.PI) / 180 } });
    expect([facing(180), facing(-180), facing(540), facing(-179.8)]).toEqual(Array(4).fill('armor-husky.ur5e..0.0.180'));
    expect([facing(-90), facing(270)]).toEqual(Array(2).fill('armor-husky.ur5e..0.0.-90'));
    expect([facing(0), facing(-360), facing(0.2)]).toEqual(Array(3).fill('armor-husky.ur5e'));
  });

  it('is nothing when it names no base and arm', () => {
    for (const query of ['', 'build', 'build=', 'build=armor-husky', 'build=armor-husky.', 'build=.ur5e', 'build=..', 'robot=ur5e', 'name=Porter', 'build=a%2Fb.ur5e', 'build=<b>.ur5e', 'build=a b.ur5e']) {
      expect(read(query), query).toBeNull();
    }
  });

  it('fills in the plainest for what makes no sense in it', () => {
    expect(read('build=armor-husky.ur5e.chainsaw.x.y.z.lots')!.build).toEqual(plain);
    expect(read('build=armor-husky.ur5e.flange.NaN.Infinity.-Infinity.')!.build).toEqual(plain);
    expect(read('build=armor-husky.ur5e.suction.50.0.0.2000.and.more.of.it')!.build).toEqual({ ...plain, tool: 'suction', at: { x: 0.05, y: 0, yaw: 0 }, load: 2 });
    expect(read('build=armor-husky.ur5e..9e99.-9e99.9e99.9e99')!.build).toMatchObject({ at: { x: 2, y: -2 }, load: 1000 });
    expect(read('build=armor-husky.ur5e....-5000')!.build.load).toBe(1);
    expect(read('build=constructor.__proto__')!.build).toMatchObject({ base: 'constructor', arm: '__proto__' });
  });

  it('carries what it is for, which makes it no other robot', () => {
    const sands: RobotBuild = { ...plain, purpose: 'sand' };
    expect(buildQuery(sands, null)).toEqual({ build: recipeText(plain), for: 'sand', name: null });
    expect(read('build=armor-husky.ur5e&for=sand')!.build).toEqual(sands);
    for (const odd of ['', 'knitting', 'constructor']) expect(read(`build=armor-husky.ur5e&for=${odd}`)!.build, odd).toEqual(plain);
  });

  it('carries a name, tidied', () => {
    expect(buildQuery(plain, 'Porter')).toEqual({ build: 'armor-husky.ur5e', for: null, name: 'Porter' });
    expect(read(String(new URLSearchParams({ build: recipeText(plain), name: 'Karl & Söhne #1 / "Ü"' })))!.name).toBe('Karl & Söhne #1 / "Ü"');
    expect(read('build=a.b&name=%20%20')!.name).toBeNull();
    expect(read('build=a.b')!.name).toBeNull();
    expect(plainName('  two\n lines\u0000 and‮ more  ')).toBe('two lines and more');
    expect(plainName('x'.repeat(500))).toHaveLength(60);
  });
});

/** What an imported robot weighs: what its URDF states, or its maker's figure shared out over the links. */
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { bodyMasses } from '../../../../../scripts/robots/armor/compile/measure.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { setGeomDefaults } from '../../../../../scripts/robots/armor/compile/mjcf-post.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { balance, weigh } from '../../../../../scripts/robots/armor/compile/weigh.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { finishUrdf, loadUrdf } from '../../../../../scripts/robots/armor/prepare/urdf-rewrite.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { writeXml } from '../../../../../scripts/robots/armor/prepare/xml-write.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { parseXml } from '../../../../../scripts/robots/mjcf/parse-xml.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { createLoader } from '../../../../../scripts/robots/verify/compile.mjs';

interface Body { mass: number; pos: number[]; inertia: number[] }
interface Mass { kg: number; byVolume?: boolean; centresByVolume?: boolean; links?: Record<string, number>; centre?: number[] }

let loader: { mj: any; compile: (file: string) => { model?: any; error?: string } };
beforeAll(async () => { loader = await createLoader(); });

function compiled(text: string, file: string) {
  loader.mj.FS.writeFile(file, text);
  const { model, error } = loader.compile(file);
  if (!model) throw new Error(error);
  return model;
}

const box = (tag: string, length: number, x = 0) => `<${tag}><origin xyz="${x} 0 0"/><geometry><box size="${length} 1 1"/></geometry></${tag}>`;
const part = (length: number, x = 0) => box('visual', length, x) + box('collision', length, x);
const stated = (kg: number) => `<inertial><mass value="${kg}"/><inertia ixx="${kg}" iyy="${kg}" izz="${kg}" ixy="0" ixz="0" iyz="0"/></inertial>`;

// Both links of `weighed` start at the same spot.
function balancePoint(bodies: Map<string, Body>): number[] {
  const all = [...bodies.values()], kg = all.reduce((sum, b) => sum + b.mass, 0);
  return [0, 1, 2].map((i) => all.reduce((sum, b) => sum + b.mass * b.pos[i], 0) / kg);
}

// Two links on one joint, taken the way compile/child.mjs takes a robot.
function weighed(base: string, arm: string, mass?: Mass): Record<string, Body> {
  const urdf = `<robot name="r"><link name="base">${base}</link><link name="arm">${arm}</link>
    <joint name="j" type="continuous"><parent link="base"/><child link="arm"/><axis xyz="0 0 1"/></joint></robot>`;
  const model = compiled(finishUrdf(loadUrdf(urdf, 'r'), () => null), '/r.urdf');
  loader.mj.mj_saveLastXML('/saved.xml', model);
  const root = parseXml(loader.mj.FS.readFile('/saved.xml', { encoding: 'utf8' }), 'r');
  setGeomDefaults(root);
  const measure = (tree: unknown) => bodyMasses(compiled(writeXml(tree), '/r.xml'));
  if (mass) weigh(root, mass, measure);
  if (mass?.centre) balance(root, mass.centre, balancePoint(measure(root)));
  return Object.fromEntries(measure(root));
}

describe('a robot whose URDF states its weights', () => {
  it('gets none from the shapes of a link without one', () => {
    const { base, arm } = weighed(part(1), stated(2) + part(3));
    expect(base.mass).toBeLessThan(0.001);
    expect(arm.mass).toBeCloseTo(2);
  });

  it("keeps their proportions when scaled to its maker's figure", () => {
    const { base, arm } = weighed(stated(1) + part(5), stated(3) + part(1), { kg: 8 });
    expect([base.mass, arm.mass, arm.inertia[0]]).toEqual([2, 6, 6].map((v) => expect.closeTo(v, 4)));
  });

  it.each([['of its own', stated(1) + part(5), 2], ['of none', part(1), 2]])('puts them where the shapes are, beside a base %s', (_, own, kg) => {
    const { base, arm } = weighed(own, stated(3) + part(3, 4), { kg: 8, centresByVolume: true });
    expect([base.mass, arm.mass, ...arm.pos]).toEqual([kg, 6, 4, 0, 0].map((v) => expect.closeTo(v, 4)));
    expect([...arm.inertia].sort((a, b) => a - b)).toEqual([1, 5, 5].map((v) => expect.closeTo(v, 4)));
  });
});

describe("a robot whose maker's figure is all there is", () => {
  it.each([['no weights', '', {}], ['zeros', stated(0), {}], ['weights that are no good', stated(5), { byVolume: true }]])('shares it by volume over a URDF with %s', (_, own, how) => {
    const { base, arm } = weighed(own + part(1), own + part(3), { kg: 8, ...how });
    expect([base.mass, arm.mass]).toEqual([2, 6].map((v) => expect.closeTo(v, 4)));
    expect([...arm.inertia].sort((a, b) => a - b)).toEqual([1, 5, 5].map((v) => expect.closeTo(v, 4)));
  });

  it('weighs what is seen where a link has no collision shape, and no shell that is never seen', () => {
    expect(weighed(part(1), box('visual', 3), { kg: 8 }).arm.mass).toBeCloseTo(6);
    expect(weighed(part(1), box('collision', 3), { kg: 8 }).base.mass).toBeCloseTo(8);
  });

  it('gives single links the weight known for them, and the rest what is left', () => {
    const { base, arm } = weighed(part(1), part(3), { kg: 8, links: { arm: 5 } });
    expect([base.mass, arm.mass]).toEqual([3, 5].map((v) => expect.closeTo(v, 4)));
    expect(weighed(part(1), part(3), { kg: 8, links: { arm: 0 } }).base.mass).toBeCloseTo(8);
    expect(() => weighed(part(1), part(3), { kg: 8, links: { leg: 1 } })).toThrow(/no link leg/);
  });

  it('balances where its maker says, by moving the centre of the heaviest link', () => {
    const bodies = weighed(part(3), part(1, 2), { kg: 8, centre: [0.1, -0.2, 0.3] });
    expect(balancePoint(new Map(Object.entries(bodies)))).toEqual([0.1, -0.2, 0.3].map((v) => expect.closeTo(v, 4)));
    expect([bodies.base.mass, bodies.arm.mass, ...bodies.arm.pos]).toEqual([6, 2, 2, 0, 0].map((v) => expect.closeTo(v, 4)));
  });
});

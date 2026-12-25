/** What the importer corrects in a maker's URDF before MuJoCo reads it. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { finishUrdf, loadUrdf, mirrorMeshes } from '../../../../../scripts/robots/armor/prepare/urdf-rewrite.mjs';

const wheel = (name: string, scale = '') => `<link name="${name}">
  <visual><geometry><mesh filename="wheel.stl"${scale}/></geometry></visual>
  <collision><geometry><mesh filename="wheel.stl"${scale}/></geometry></collision></link>`;
const joint = (child: string, twice = '') => `<joint name="${child}_joint" type="continuous"><parent link="base"/><child link="${child}"/>${twice}<axis xyz="0 1 0"/></joint>`;
const urdf = (...parts: string[]) => `<robot name="cart"><link name="base"/>${parts.join('')}</robot>`;

describe('Reading a URDF', () => {
  it('keeps the first child of a joint that names it twice', () => {
    const { robot } = loadUrdf(urdf(wheel('left'), joint('left', '<child link="left"/>')), 'cart');
    const [only, ...more] = robot.children.find((c: { name: string }) => c.name === 'joint').children.filter((c: { name: string }) => c.name === 'child');
    expect(only.attrs.link).toBe('left');
    expect(more).toEqual([]);
  });

  it('mirrors what is drawn of the named links, and nothing else', () => {
    const model = loadUrdf(urdf(wheel('left'), wheel('right', ' scale="2 2 2"'), joint('left'), joint('right')), 'cart');
    mirrorMeshes(model, ['right']);
    const scales = [...finishUrdf(model, () => 'wheel.stl').matchAll(/<mesh [^>]*>/g)].map(([mesh]) => /scale="([^"]*)"/.exec(mesh)?.[1] ?? null);
    expect(scales).toEqual([null, null, '-2 2 2', '2 2 2']);
  });
});

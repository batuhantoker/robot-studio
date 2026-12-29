/** Which tools go over a part, and how much of it at a time; and which join sheets. */
import { expect, it } from 'vitest';
import { coversOf, weldsOf } from '@/app/site/work/covers';
import { buildRig } from '@/cad/assembly/mjcf/tool';
import { MaterialSet } from '@/cad/materials/library';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import { sizeOn } from '@/core/robot/effectors/products';
import type { EffectorKind } from '@/core/robot/schema/types';
import { coversBy, wearsOf } from '@/core/site/surface/tools';

const mats = new MaterialSet(), measured = (kind: EffectorKind, size: number) => coversOf(buildRig(kind, size, mats));

it('are the sander, the spray gun and the scanner', () => {
  expect(EFFECTOR_LIST.filter(({ kind }) => measured(kind, 0.05)).map(({ kind }) => kind)).toEqual(['sander', 'spray_gun', 'scanner']);
});

it('do as much at a time as is said of one that nobody has at hand yet, on small arms and big ones', () => {
  for (const { kind } of EFFECTOR_LIST) for (const flange of [0.02, 0.041, 0.128]) {
    const is = measured(kind, sizeOn(kind, { size: flange })), said = coversBy(kind);
    expect(said?.does, kind).toBe(is?.does);
    if (is) expect(said!.wide, kind).toBeCloseTo(is.wide, 9);
  }
  expect([coversBy(null), coversBy('flange'), coversBy('sander')!.wide]).toEqual([null, null, expect.closeTo(0.065, 3)]);
});

it('are others than the gun that takes sheets from both sides', () => {
  const opens = (kind: EffectorKind) => weldsOf(buildRig(kind, sizeOn(kind, { size: 0.128 }), mats));
  expect(EFFECTOR_LIST.filter(({ kind }) => opens(kind)).map(({ kind }) => kind)).toEqual(['weld_gun']);
  expect(opens('weld_gun')).toBeCloseTo(0.06, 2);
  expect([wearsOf('weld_gun'), wearsOf('sander')?.does, wearsOf('torch'), wearsOf(null)]).toEqual([{ does: 'weld' }, 'sand', null, null]);
  expect([wearsOf('panel_gripper'), wearsOf('wheel_gripper')]).toEqual([{ does: 'fit' }, { does: 'fit', wheels: true }]);
});

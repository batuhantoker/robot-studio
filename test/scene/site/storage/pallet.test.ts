import type * as THREE from 'three';
import { expect, it } from 'vitest';
import type { Kind, Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { type PalletSet, pallet } from '@/core/site/storage/pallet';
import { drawPallet } from '@/scene/site/storage/pallet';
import { canvasStub } from '../../../support/page/canvas';

canvasStub();

it('leaves the marks of its place on the floor while the pallet is away', () => {
  const its = made(pallet as unknown as Kind, { set: {} }) as unknown as Made<PalletSet>, { group, seeThrough, pose } = drawPallet(its), seen = (there: boolean) => {
    pose!({ ...pallet.runs!.start(its), there }, 0);
    return [group, seeThrough!].map((g) => g.children.some((o: THREE.Object3D) => o.visible));
  };
  expect([true, false, true].map(seen)).toEqual([[true, true], [false, true], [true, true]]);
});

/** The handles on a robot's tools: only on what there is to move. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChainFrames } from '@/core/chain/model/types';
import { EffectorsOverlay } from '@/scene/overlays/handles/effectors';

const at = (x: number) => ({ tip: { p: [x, 0, 0] } }) as unknown as ChainFrames;
const above = (x: number) => new THREE.Raycaster(new THREE.Vector3(x, 0, 5), new THREE.Vector3(0, 0, -1));

describe('tool handles', () => {
  it('has one on each limb that moves, to grab where it is not the one in focus', () => {
    const o = new EffectorsOverlay();
    o.rebuild([true, false, true], 1);
    o.update([at(0), at(1), at(2)], 0);
    expect(o.group.children).toHaveLength(2);
    expect([0, 1, 2].map((x) => o.hit(above(x)))).toEqual([null, null, 2]);
  });

  it('has none where a single limb moves, as an arm on wheels', () => {
    const o = new EffectorsOverlay();
    o.rebuild([false, false, true], 1);
    o.update([at(0), at(1), at(2)], 0);
    expect(o.group.children).toHaveLength(0);
    expect(o.hit(above(2))).toBeNull();
  });
});

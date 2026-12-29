import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GOODS, type LooseId } from '@/core/site/goods';
import { drawGood } from '@/scene/site/goods/draw';

const DONE = [[], ['begun'], ['sealed'], ['pressed'], ['milled'], ['turned'], ['checked'], ['sealed', 'rejected']];

it.each(Object.keys(GOODS) as LooseId[])('draws a %s inside its own size whatever was done to it, so that others can lie on it', (what) => {
  const [l, w, h] = GOODS[what].size;
  for (const done of DONE) {
    const { min, max } = new THREE.Box3().setFromObject(drawGood({ what, done }), true);
    const over = [-l / 2 - min.x, -w / 2 - min.y, -min.z, max.x - l / 2, max.y - w / 2, max.z - h];
    expect([done, over.filter((o) => o > 0.0015)]).toEqual([done, []]);
  }
});

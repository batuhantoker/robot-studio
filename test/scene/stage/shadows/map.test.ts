/** Shadow maps: only for the light that shines, and as small as shadows need them. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { SLICES } from '@/scene/stage/shadows/cascades';
import { GRAIN, ownMap, shareOut } from '@/scene/stage/shadows/map';
import { Sun } from '@/scene/stage/shadows/sun';

it('has one byte of colour and two of depth, in the renderer’s own size', () => {
  const { shadow } = new Sun();
  shadow.mapSize.set(1024, 1024);
  const { width, height, texture, depthTexture } = ownMap(shadow);
  expect([width, height, texture.format, texture.type]).toEqual([1024 * SLICES, 1024, THREE.RedFormat, THREE.UnsignedByteType]);
  expect([depthTexture!.type, depthTexture!.compareFunction, 2 ** -16]).toEqual([THREE.UnsignedShortType, THREE.LessEqualCompare, GRAIN]);
  // The light asks for its frame's size again with every picture.
  expect(shadow.getFrameExtents().toArray()).toEqual([SLICES, 1]);
});

it('goes from one light to the other as they take turns', () => {
  const key = new THREE.DirectionalLight(), sun = new Sun(), lights = [key, sun], freed: string[] = [], has = () => lights.map((l) => !!l.shadow.map);
  const shines = (light: THREE.Light) => { for (const l of lights) l.visible = l === light; shareOut(lights); };
  shines(key);
  const first = key.shadow.map!;
  first.addEventListener('dispose', () => freed.push('key'));
  expect(has()).toEqual([true, false]);
  shareOut(lights);
  expect([key.shadow.map === first, freed]).toEqual([true, []]);
  shines(sun);
  expect([has(), freed]).toEqual([[false, true], ['key']]);
});

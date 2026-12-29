/** Shadow maps are the largest pictures there are: the renderer's own have colours nobody reads, and depths finer than needed. */
import * as THREE from 'three';

/** Depths in a map are this far apart, as a part of what it reaches over. */
export const GRAIN = 2 ** -16;

/** A map for this light, at three eighths of the usual memory. */
export function ownMap(shadow: THREE.LightShadow): THREE.WebGLRenderTarget {
  const { x, y } = shadow.getFrameExtents().clone().multiply(shadow.mapSize);
  const depthTexture = new THREE.DepthTexture(x, y, THREE.UnsignedShortType);
  depthTexture.compareFunction = THREE.LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(x, y, { format: THREE.RedFormat, depthTexture });
}

/** Only a light that shines has a map. */
export function shareOut(lights: readonly { visible: boolean; shadow: THREE.LightShadow }[]): void {
  for (const { visible, shadow } of lights) {
    if (visible === !!shadow.map) continue;
    shadow.map?.dispose();
    shadow.map = visible ? ownMap(shadow) : null;
  }
}

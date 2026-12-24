/** What draws an item: built once for its settings, then posed each frame from what the item remembers. */
import type * as THREE from 'three';
import type { Settings } from '../../core/site/types';
import type { Made } from '../../core/site/kind';

export interface Drawing<M = any> {
  /** In the item's own frame, in metres, standing on z = 0. */
  group: THREE.Group;
  /** Wire mesh and glass: ambient occlusion would shade what is seen through them as if they were solid. */
  seeThrough?: THREE.Group;
  /** Stand what moves as the item has it now; it may run several times for one moment, or not at all. */
  pose?(m: M, time: number): void;
  /** Where it is looked at from, in its own frame, for walls that would be in the way. */
  seen?(eye: THREE.Vector3): void;
}

export type Draw<S extends Settings = any, M = any> = (it: Made<S>) => Drawing<M>;

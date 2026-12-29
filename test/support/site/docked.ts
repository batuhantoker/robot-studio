/** A loading dock with a truck beside its way in, which looks after all pallets on the stage. */
import { out } from '@/core/site/frames';
import type { Item, Settings, Spot } from '@/core/site/types';
import { item } from './made';

/** `at` is the dock, with x going out to its lorry. */
export function docked(at: Spot, set: Settings = {}): Item[] {
  const { x, y, yaw } = out(at, { x: -2.4, y: 2.6, yaw: 0 });
  return [item('dock-1', at.x, at.y, at.yaw), item('truck-1', x, y, yaw, set)];
}

/** The part that a robot goes all over: what holds it, and where. */
import type { Layout } from '../layout';
import type { Spot } from '../types';
import type { Patch } from './patch';

export interface HeldPart {
  /** What holds it, and where that stands. */
  id: string;
  at: Spot;
  patch: Patch;
}

/** Null where nothing on the stage by that name holds one. */
export function partOn({ items }: Pick<Layout, 'items'>, id: unknown): HeldPart | null {
  const its = items.get(String(id)), patch = its?.kind.surface?.(its.it);
  return patch ? { id: its!.item.id, at: its!.item.at, patch } : null;
}

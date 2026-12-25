/** What lies over a joint: goods on the conveyor before or after this one, seen from here. */
import { into } from '../../frames';
import { type Good, lengthAlong } from '../../goods';
import type { Now } from '../../run/behaviour';
import type { Pose } from '../../types';

export interface Seen {
  good: Good;
  /** In this item's frame. */
  at: Pose;
  /** How far it reaches along x to either side of its middle, and along y. */
  half: number;
  wide: number;
}

export const seen = (good: Good, at: Pose): Seen => ({ good, at, half: lengthAlong(good, at.yaw) / 2, wide: lengthAlong(good, at.yaw + Math.PI / 2) });

/** The goods on what joins one of this item's ports: `next` after a way out, `from` before a way in. */
export function beyond(now: Now, port: string, to: 'next' | 'from'): Seen[] {
  // The key is that of `end` in layout.ts, which can't be loaded here: it knows every kind.
  const joint = now.around.layout[to].get(`${now.id}.${port}`);
  return joint ? now.around.allGoods().filter((g) => g.on === joint.item).map((g) => seen(g, into(now.at, now.around.where(g)))) : [];
}

/** What comes in next at a port, once it is about to. */
export const nextAt = (now: Now, port: string): Seen | undefined =>
  now.coming(port) > -0.05 ? beyond(now, port, 'from').sort((a, b) => b.at.x + b.half - a.at.x - a.half)[0] : undefined;

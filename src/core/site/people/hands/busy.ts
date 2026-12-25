/** Hands that are at something for a while without taking it: a part on a bench, or a panel. */
import type { Vec3 } from '../../../math/linear/vec';
import { into, turned } from '../../frames';
import type { Spot } from '../../types';
import { go } from '../walk/go';
import { type Walker, does, spotOf, toward } from '../walk/walker';
import { turnsTo } from '../walk/turn';
import { STANDS, floorOf, roomAt } from '../ways/floor';
import { READY } from './load';

/** What they work at: where they stand for it, where that is on the stage, and how far apart their hands are (m). */
export interface Work {
  stand: Spot;
  at: Vec3;
  apart: number;
}

/** So fast the hands go there (m/s), and so far they reach (m). */
const REACHES = 0.9, FAR = 0.7;
/** They don't turn further than this from what they stand at (rad). */
const ASIDE = 0.8;

export type Busy = 'goes' | 'works' | 'lost' | 'tight';

/** On with it; `works` once their hands are there, and `tight` where nobody fits in. */
export function worksAt(now: Walker, { stand, at: [x, y, z], apart }: Work, pace: number): Busy {
  const { m, dt } = now;
  if (m.does !== 'works' && roomAt(floorOf(now.around.layout), stand.x, stand.y) < STANDS) return 'tight';
  const got = m.does === 'works' ? 'there' : go(now, [stand], pace);
  if (got !== 'there') return got === 'none' ? 'lost' : 'goes';
  const { x: px, y: py } = spotOf(now), off = turned(Math.atan2(y - py, x - px) - stand.yaw), yaw = stand.yaw + Math.min(Math.max(off, -ASIDE), ASIDE);
  turnsTo(now, turned(yaw - now.at.yaw));
  const p = into(spotOf(now), { x, y, yaw: 0 }), far = Math.hypot(p.x, p.y), near = Math.min(1, FAR / far), to = [Math.max(0.28, p.x * near), p.y * near, z], h = m.hands ?? READY;
  const left = Math.hypot(to[0] - h[0], to[1] - h[1], to[2] - h[2]), by = left > 0 ? toward(0, left, REACHES * dt) / left : 0;
  m.hands = [h[0] + (to[0] - h[0]) * by, h[1] + (to[1] - h[1]) * by, h[2] + (to[2] - h[2]) * by];
  m.apart = apart;
  does(m, 'works', dt);
  return left < 0.01 ? 'works' : 'goes';
}

/** The hands come away from it. */
export function restsFrom({ m }: Walker): void {
  if (m.does !== 'works') return;
  [m.does, m.since, m.hands, m.apart] = ['stands', 0, null, 0];
}

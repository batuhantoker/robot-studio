/** Where hangers have a panel by its lower edge, wherever that goes: a rear door is cut out for the wheel, and a hood is narrower ahead. */
import { applyTransform, invert } from '../../../math/linear/transform';
import type { Vec3 } from '../../../math/linear/vec';
import { nameIn, productIn } from '../../products/all';
import { frameOf } from '../../robots/moves/held';
import { hungAs } from './track';

/** A wheel lies on two bars, each this share of its radius from the middle. */
export const BARS = 0.55;
/** So wide is a hook, and so far its lip stands up before the panel (m). */
export const HOOK = { wide: 0.045, lip: 0.05 };
/** Hooks are at such a share of a panel's length from the middle to its end, or as much further in as it takes for its edge to be no higher than that above its lowest place (m). */
const FAR = 0.75, STEP = 0.05, RISE = 0.06;
/** Sheet is felt for in such steps, and as near as that (m). */
const FEEL = 0.006, NEAR = 0.004;
/** A cup keeps so far off a hook (m). */
const AIR = 0.01;

/** In the frame of its hanger: how far back along the loop it is, and how high the edge that lies on it. */
export interface Hook {
  y: number;
  low: number;
}

function found(what: string): readonly Hook[] {
  const { at, in: inner, out, back, front, low } = hungAs(what), own = invert(frameOf(at)), product = productIn(what), name = nameIn(what), middle = (back - front) / 2, half = (back + front) / 2;
  const isSheet = (y: number, z: number) => { for (let x = -inner; x < out + FEEL; x += FEEL) if (product.fills(name, applyTransform(own, [x, y, z]), NEAR)) return true; return false; };
  return [-1, 1].map((side) => {
    for (let share = FAR; share > 0; share -= STEP) for (let z = low; z < low + RISE; z += FEEL) if (isSheet(middle + side * share * half, z)) return { y: middle + side * share * half, low: z };
    return { y: middle + side * FAR * half, low };
  });
}

const known = new Map<string, readonly Hook[]>();

export function hooksOf(what: string): readonly Hook[] {
  const was = known.get(what) ?? found(what);
  known.set(what, was);
  return was;
}

/** Whether a cup of that radius would be before the lip of a hook, at a place in the panel's own frame. */
export function isAtHook(what: string, p: Vec3, r: number): boolean {
  const [, y, z] = applyTransform(frameOf(hungAs(what).at), p);
  return hooksOf(what).some((hook) => z - r < hook.low + HOOK.lip + AIR && Math.abs(y - hook.y) < HOOK.wide / 2 + r + AIR);
}

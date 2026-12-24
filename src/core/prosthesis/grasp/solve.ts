/** From the open hand to contact: the object at its size, and every digit's path until it meets the surface. */
import type { Vec3 } from '../../math/linear/vec';
import { closeOn, type HandSurface, type Held, lowestPoint } from '../closure';
import { scaledShape } from '../held';
import { jointsFor, type MotorMap, openMotors } from '../motors';
import type { Stand } from '../stand';
import type { DigitPath, Grasp, GraspPlan } from './types';

const STAGGER = 0.035;
/** How far the Size slider moves the object: past this the hand's grip no longer fits it. */
const SIZES: [number, number] = [0.8, 1.2];
/** No joint step larger than this when a digit is walked from open to where it starts closing. */
const STEP = 0.03;

export function heldAt(g: Grasp, size: number): { held: Held; stand: Stand } {
  const [lo, hi] = g.sizes ?? SIZES;
  const k = Math.min(Math.max(size, lo), hi);
  const c = g.at.p;
  return {
    held: { shape: scaledShape(g.shape, k), pose: g.at },
    stand: { ...g.stand, at: [0, 1, 2].map((i) => c[i] + (g.stand.at[i] - c[i]) * k) as Vec3 },
  };
}

/** Closes the hand on the object, digit by digit in order. `touches` says whether a pose touches the hand itself. */
export function solveGrasp(g: Grasp, map: MotorMap, surface: HandSurface, q: number[], touches: (q: number[]) => boolean, size = 1): GraspPlan {
  const motor = (n: string) => {
    const i = map.motors.findIndex((m) => m.name === n);
    if (i < 0) throw new Error(`grasp ${g.name}: no motor ${n}`);
    return i;
  };
  const open = openMotors(map, g.open);
  const ready = [...open];
  for (const d of Object.values(g.digits)) for (const [n, v] of Object.entries(d.set ?? {})) ready[motor(n)] = v;
  const { held, stand } = heldAt(g, size);
  let u = [...ready];
  const digits: DigitPath[] = [];
  const beats = [...g.order, Object.keys(g.digits).filter((n) => !g.order.flat().includes(n))];
  beats.forEach((group, beat) => {
    for (const name of group) {
      const d = g.digits[name];
      const closing = Object.entries(d.close ?? {}).map(([n, rate]) => {
        const m = motor(n);
        return { motor: m, rate, stop: d.stop?.[n] ?? map.motors[m].range[rate > 0 ? 1 : 0] };
      });
      const links = surface.links.flatMap((l, k) => (name === 'hand' ? !!l.finger : l.finger === name) ? [k] : []);
      const c = closeOn(surface, map, q, u, closing, links, held, (v) => touches(jointsFor(map, v, q)));
      const motors = [...new Set([...Object.keys(d.set ?? {}).map(motor), ...closing.map((m) => m.motor)])];
      const far = Math.max(0, ...motors.map((m) => Math.abs(ready[m] - open[m])));
      const steps = Math.ceil(far / STEP);
      const walk = Array.from({ length: steps }, (_, i) => c.path[0].map((v, m) => (motors.includes(m) ? open[m] + (ready[m] - open[m]) * (i / steps) : v)));
      digits.push({ name, motors, path: [...walk, ...c.path], delay: Math.min(beat, g.order.length - 1) * STAGGER, touching: c.touching });
      u = c.path[c.path.length - 1];
    }
  });
  return { grasp: g, held, stand, floor: lowestPoint(surface, q), open, shut: u, digits };
}

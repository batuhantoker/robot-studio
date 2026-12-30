/** Products written down as parts, in the middle of their own frame and as large as they are asked to be. */
import type { Vec3 } from '../../../math/linear/vec';
import { boxed } from '../made/body';
import type { PartData, ProductData, ShapeData } from '../made/data';
import { around } from '../made/faces';

const three = (fn: (k: number) => number): Vec3 => [fn(0), fn(1), fn(2)];
/** Without what only comes from reckoning with fractions. */
const tidy = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;

/** How long, wide and high it is with all of its parts on (m). */
export function wholeOf(parts: ProductData['parts']): { lo: Vec3; size: Vec3 } {
  const { lo, hi } = around(Object.values(parts).map(({ at, size }) => boxed(at, size)));
  return { lo, size: three((k) => tidy(hi[k] - lo[k])) };
}

/** `stays` for one that has its middle where that belongs already, whatever sticks out of it to one side. */
export function scaled(data: ProductData, size?: Vec3, stays = false): ProductData {
  const { lo, size: was } = wholeOf(data.parts), by = three((k) => (size ? size[k] / was[k] : 1)), off = three((k) => (stays ? 0 : lo[k] + (k < 2 ? was[k] / 2 : 0)));
  if ([...by.map((f) => f - 1), ...off].every((v) => Math.abs(v) < 1e-9)) return data;
  const times = (v: Vec3): Vec3 => three((k) => tidy(v[k] * by[k]));
  const shape = (s: ShapeData): ShapeData => {
    const { box, frame, tray, drum, axis = 'z', at } = s, k = 'xyz'.indexOf(axis);
    // A drum stays round.
    return { ...s, ...(box && { box: times(box) }), ...(frame && { frame: times(frame) }), ...(tray && { tray: times(tray) }), ...(at && { at: times(at) }), ...(drum && { drum: [tidy(drum[0] * Math.sqrt((by[0] * by[1] * by[2]) / by[k])), tidy(drum[1] * by[k])] as const }) };
  };
  const part = (p: PartData): PartData => {
    // What it weighs goes by its two larger sides, as sheets stay about as thick.
    const [, a, b] = [0, 1, 2].sort((i, j) => p.size[i] - p.size[j]);
    return { ...p, size: times(p.size), at: three((k) => tidy((p.at[k] - off[k]) * by[k])), mass: +(p.mass * by[a] * by[b]).toFixed(3), ...(p.hold && { hold: times(p.hold) }), ...(p.shapes && { shapes: p.shapes.map(shape) }) };
  };
  return { ...data, parts: Object.fromEntries(Object.entries(data.parts).map(([name, p]) => [name, part(p)])) };
}

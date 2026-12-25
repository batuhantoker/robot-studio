/** Slow changes that come from the time alone: held for a while, then gone over to something else. */
import { ease } from '../body/follow';

/** A number from -1 to 1 for a whole number and a row of them. */
const chance = (k: number, row: number): number => {
  const x = Math.sin(k * 127.1 + row * 311.7) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
};

/** From -1 to 1: something new every `every` seconds, gone over to in `over` seconds. */
export function drift(time: number, row: number, every: number, over: number): number {
  const k = Math.floor(time / every), t = ease((time - k * every) / over);
  return chance(k - 1, row) * (1 - t) + chance(k, row) * t;
}

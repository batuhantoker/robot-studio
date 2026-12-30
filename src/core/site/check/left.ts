/** What only shows while a line runs: units go on with something left out, as no robot gets to it from where it stands. */
import { leftOut } from '../run/counts/covered';
import type { Plant } from '../run/plant';
import type { Problem } from './problem';

export const left = (plant: Plant): Problem[] =>
  leftOut(plant).map(({ on, words }) => ({ id: `left:${on}`, level: 'care', words: words.map((w) => (typeof w === 'string' ? w : { id: w.thing })), eases: on }));

/** Points on the car's outside, and the way out of the sheet there. */
import { casts } from '../../cast';
import { outside } from './surface';

export const { outOf, onto, through } = casts(outside);

/** How far a car has come that is on the line when the stage starts. */
import type { ChoiceField } from '../../kind';
import { type Step, upTo } from '../../products/car/steps';
import { COLOURS, type ColourId } from '../../products/colours';
import type { Spot } from '../../types';
import { LINE } from './size';

export const NONE = 'none';
/** One colour after the other. */
export const BY_TURNS = 'turns';

/** By the last step that is done. */
const STATES = [
  ['floor', 'Car floor'], ['roof', 'Body, not welded'], ['welded', 'Welded body'], ['tailgate', 'Body with doors'], ['primed', 'Primed body'], ['painted', 'Painted body'],
  ['window-rear', 'With windshield'], ['bumper-rear', 'All but the wheels'], ['wheel-rear-right', 'Finished car'], ['checked', 'Checked car'],
] as const satisfies readonly (readonly [Step, string])[];

export const carField = (label: string, start: string, none = true): ChoiceField => ({ type: 'choice', label, options: [...(none ? [[NONE, 'None'] as const] : []), ...STATES], start });

/** The colours by turns. */
export function colourAt(i: number): ColourId {
  const all = Object.keys(COLOURS) as ColourId[];
  return all[((i % all.length) + all.length) % all.length];
}

type Where = Pick<Spot, 'x' | 'y'>;
/** The colour of a car at an item, `more` cars further on: cars behind each other differ. */
export const colourOn = ({ x, y }: Where, more = 0): ColourId => colourAt(Math.round((x + y) / LINE.pitch) + more);
/** All that has been done to such a car. */
export const doneAs = (state: string, at: Where = { x: 0, y: 0 }): string[] => upTo(state as Step, colourOn(at));

/** How far a car has come that is on the line when the stage starts. */
import type { ChoiceField } from '../../kind';
import type { Spot } from '../../types';
import { COLOURS, type ColourId } from '../colours';
import { type Step, upTo } from '../steps';
import { LINE } from './size';

export const NONE = 'none';
/** One colour after the other. */
export const BY_TURNS = 'turns';

/** By the last step that is done. */
const STATES = [
  ['floor', 'Car floor'], ['roof', 'Body, not welded'], ['welded', 'Welded body'], ['tailgate', 'Body with doors'], ['primed', 'Primed body'], ['painted', 'Painted body'],
  ['window-rear', 'With windscreen'], ['bumper-rear', 'Finished car'], ['checked', 'Checked car'],
] as const satisfies readonly (readonly [Step, string])[];

export const carField = (label: string, start: string, none = true): ChoiceField => ({ type: 'choice', label, options: [...(none ? [[NONE, 'None'] as const] : []), ...STATES], start });

/** The colours by turns. */
export function colourAt(i: number): ColourId {
  const all = Object.keys(COLOURS) as ColourId[];
  return all[((i % all.length) + all.length) % all.length];
}

/** All that has been done to such a car; its colour hangs on where the item stands, so that cars behind each other differ. */
export const doneAs = (state: string, { x, y }: Pick<Spot, 'x' | 'y'> = { x: 0, y: 0 }): string[] => upTo(state as Step, colourAt(Math.round((x + y) / LINE.pitch)));

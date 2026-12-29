/** A driverless truck that looks after all pallets on the stage. */
import type { Kind } from '../kind';
import type { Setting } from '../types';
import { roundsOf, solidsOf } from './body';
import { type TruckMemory, type Trucker, atHome, moved } from './memory';
import { works } from './work';

export interface TruckSet extends Record<string, Setting> {
  pace: number;
  look: number;
}

export const truck: Kind<TruckSet, TruckMemory> = {
  id: 'truck',
  group: 'people',
  label: 'Pallet truck',
  hint: 'Takes pallets to a loading dock and brings new ones',
  fields: {
    pace: { type: 'number', label: 'Pace', min: 0.4, max: 2, step: 0.1, start: 1.2, unit: 'm/s' },
    look: { type: 'number', label: 'Looks', min: 1, max: 5, step: 1, start: 1, unit: '' },
  },
  solids: (_it, m) => solidsOf(m ?? atHome()),
  rounds: (_it, m) => roundsOf(m).map((round) => ({ ...round, ...(m.way && { line: m.way.legs[m.way.leg].line }), ...(m.asks && { asks: { who: m.asks, line: m.wants.map(({ x, y }) => [x, y]) } }) })),
  runs: {
    start: atHome,
    step: (now) => works(now as Trucker),
    frees: () => false,
    says: ({ say }) => say,
    moved: (now) => moved(now as Trucker),
    adapt: () => {},
  },
};

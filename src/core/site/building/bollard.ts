/** A bollard: a steel post that stops a truck before it reaches what stands behind. */
import { upon } from '../frames';
import type { Kind } from '../kind';

export interface BollardSet extends Record<string, number | string> {
  /** Of the tube, in millimetres. */
  wide: string;
  height: number;
}

export const bollard: Kind<BollardSet, undefined> = {
  id: 'bollard',
  group: 'building',
  label: 'Bollard',
  hint: 'A steel post that stops trucks at a corner or a machine',
  fields: {
    wide: { type: 'choice', label: 'Diameter', options: [['90', '9 cm'], ['159', '16 cm'], ['194', '19 cm']], start: '159' },
    height: { type: 'number', label: 'Height', min: 0.5, max: 1.2, step: 0.1, start: 1, unit: 'm' },
  },
  solids: ({ set: { wide, height } }) => [{ part: 'bollard', shape: 'drum', at: upon(0), size: [Number(wide) / 1000, Number(wide) / 1000, height] }],
};

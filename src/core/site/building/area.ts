/** A marked place on the floor: where pallets go, or what to keep clear of a robot. */
import { upon } from '../frames';
import type { Kind } from '../kind';
import type { Setting } from '../types';
import { MARK, MARKING } from './lane';

export interface AreaSet extends Record<string, Setting> {
  length: number;
  width: number;
  color: string;
  hatched: boolean;
}

export const area: Kind<AreaSet, undefined> = {
  id: 'area',
  group: 'building',
  label: 'Marked area',
  hint: 'A place for pallets, or round a robot',
  fields: {
    length: { type: 'number', label: 'Length', min: 0.5, max: 20, step: 0.1, start: 2.4, unit: 'm' },
    width: { type: 'number', label: 'Width', min: 0.5, max: 20, step: 0.1, start: 1.6, unit: 'm' },
    color: { type: 'choice', label: 'Colour', options: MARKING, start: 'yellow' },
    hatched: { type: 'switch', label: 'Stripes', hint: 'Says that nothing may stand here', start: false },
  },
  solids: ({ set: { length, width } }) => [{ part: 'marked area', shape: 'box', at: upon(0), size: [length, width, MARK], mark: true }],
  grips: ({ set: { length, width } }) => [
    ...[1, -1].map((s, i) => ({ field: 'length', per: 1, at: { x: (s * length) / 2, y: 0, yaw: s > 0 ? 0 : Math.PI }, across: 1 - i })),
    ...[1, -1].map((s, i) => ({ field: 'width', per: 1, at: { x: 0, y: (s * width) / 2, yaw: (s * Math.PI) / 2 }, across: 3 - i })),
  ],
};

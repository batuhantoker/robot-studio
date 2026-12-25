/** A cabinet for tools: waist high with drawers, or a cupboard with two doors. */
import { upon } from '../frames';
import type { Kind } from '../kind';

export interface CabinetSet extends Record<string, string> {
  type: 'drawers' | 'doors';
  color: 'blue' | 'grey';
}

/** Depth, width and height (m). */
export const CABINET = { drawers: [0.725, 0.717, 1], doors: [0.58, 1, 1.95] } as const;

export const cabinet: Kind<CabinetSet> = {
  id: 'cabinet',
  group: 'storage',
  label: 'Cabinet',
  hint: 'Tools behind doors or in drawers',
  fields: {
    type: { type: 'choice', label: 'Type', options: [['drawers', 'Drawers'], ['doors', 'Cupboard']], start: 'drawers' },
    color: { type: 'choice', label: 'Colour', options: [['blue', 'Blue'], ['grey', 'Grey']], start: 'blue' },
  },
  solids: ({ set: { type } }) => [{ part: 'cabinet', shape: 'box', at: upon(0), size: [...CABINET[type]], ...(type === 'drawers' && { top: true }) }],
  stands: ({ set: { type } }) => [{ x: CABINET[type][0] / 2 + 0.35, y: 0, yaw: Math.PI }],
};

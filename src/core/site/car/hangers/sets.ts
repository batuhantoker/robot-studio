/** What a panel conveyor brings: the panels one robot puts on a car, by turns. */
import type { ChoiceField } from '../../kind';
import type { PanelId } from '../panels';

const SETS: Readonly<Record<string, { label: string; panels: readonly PanelId[] }>> = {
  left: { label: 'Left doors and bonnets', panels: ['door-front-left', 'door-rear-left', 'bonnet'] },
  right: { label: 'Right doors and tailgates', panels: ['door-front-right', 'door-rear-right', 'tailgate'] },
  'doors-left': { label: 'Left doors', panels: ['door-front-left', 'door-rear-left'] },
  'doors-right': { label: 'Right doors', panels: ['door-front-right', 'door-rear-right'] },
  bonnet: { label: 'Bonnets', panels: ['bonnet'] },
  tailgate: { label: 'Tailgates', panels: ['tailgate'] },
  roof: { label: 'Roofs', panels: ['roof'] },
};

export const brings = (set: string): readonly PanelId[] => SETS[set].panels;
export const setField: ChoiceField = { type: 'choice', label: 'What it brings', options: Object.entries(SETS).map(([id, { label }]) => [id, label] as const), start: 'left' };

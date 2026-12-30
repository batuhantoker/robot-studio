/** What a panel conveyor brings: the panels one robot puts on a car, by turns. */
import type { ChoiceField } from '../../kind';
import type { PanelId } from '../../products/car/panels';

const SETS: Readonly<Record<string, { label: string; panels: readonly PanelId[] }>> = {
  left: { label: 'Left doors and hoods', panels: ['door-front-left', 'door-rear-left', 'bonnet'] },
  right: { label: 'Right doors and tailgates', panels: ['door-front-right', 'door-rear-right', 'tailgate'] },
  'doors-left': { label: 'Left doors', panels: ['door-front-left', 'door-rear-left'] },
  'doors-right': { label: 'Right doors', panels: ['door-front-right', 'door-rear-right'] },
  bonnet: { label: 'Hoods', panels: ['bonnet'] },
  tailgate: { label: 'Tailgates', panels: ['tailgate'] },
  roof: { label: 'Roofs', panels: ['roof'] },
  glass: { label: 'Windshields, rear windows', panels: ['windscreen', 'window-rear'] },
  front: { label: 'Front glass and bumpers', panels: ['windscreen', 'windows-left', 'bumper-front'] },
  rear: { label: 'Rear glass and bumpers', panels: ['window-rear', 'windows-right', 'bumper-rear'] },
  // Rear ones first: the place before needs the room there later on.
  'wheels-left': { label: 'Left wheels', panels: ['wheel-rear-left', 'wheel-front-left'] },
  'wheels-right': { label: 'Right wheels', panels: ['wheel-rear-right', 'wheel-front-right'] },
};

export const brings = (set: string): readonly PanelId[] => SETS[set].panels;
export const setField: ChoiceField = { type: 'choice', label: 'What it brings', options: Object.entries(SETS).map(([id, { label }]) => [id, label] as const), start: 'left' };

/** The order in which the car comes about, how far one may have come at the start of the line, and what conveyors bring for it. */
import type { PartSet } from '../product';
import type { PanelId } from './panels';

/** A panel's own name says that it is on. What is done to the whole car stands between them. */
export const STEPS = [
  'floor', 'side-left', 'side-right', 'roof', 'welded',
  'door-front-left', 'door-rear-left', 'bonnet', 'door-front-right', 'door-rear-right', 'tailgate',
  'primed', 'painted',
  'windscreen', 'window-rear', 'windows-left', 'windows-right', 'bumper-front', 'bumper-rear',
  'wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right',
  'checked',
] as const satisfies readonly (PanelId | 'welded' | 'primed' | 'painted' | 'checked')[];
export type Step = (typeof STEPS)[number];

/** By the last step that is done. */
export const STATES = [
  ['floor', 'Car floor'], ['roof', 'Body, not welded'], ['welded', 'Welded body'], ['tailgate', 'Body with doors'], ['primed', 'Primed body'], ['painted', 'Painted body'],
  ['window-rear', 'With windshield'], ['bumper-rear', 'All but the wheels'], ['wheel-rear-right', 'Finished car'], ['checked', 'Checked car'],
] as const satisfies readonly (readonly [Step, string])[];

/** The panels one robot puts on, by turns. */
export const SETS: Readonly<Record<string, PartSet & { parts: readonly PanelId[] }>> = {
  left: { label: 'Left doors and hoods', called: 'Left panels', parts: ['door-front-left', 'door-rear-left', 'bonnet'] },
  right: { label: 'Right doors and tailgates', called: 'Right panels', parts: ['door-front-right', 'door-rear-right', 'tailgate'] },
  'doors-left': { label: 'Left doors', parts: ['door-front-left', 'door-rear-left'] },
  'doors-right': { label: 'Right doors', parts: ['door-front-right', 'door-rear-right'] },
  bonnet: { label: 'Hoods', parts: ['bonnet'] },
  tailgate: { label: 'Tailgates', parts: ['tailgate'] },
  roof: { label: 'Roofs', parts: ['roof'] },
  glass: { label: 'Windshields, rear windows', parts: ['windscreen', 'window-rear'] },
  front: { label: 'Front glass and bumpers', called: 'Front glass', parts: ['windscreen', 'windows-left', 'bumper-front'] },
  rear: { label: 'Rear glass and bumpers', called: 'Rear glass', parts: ['window-rear', 'windows-right', 'bumper-rear'] },
  // Rear ones first: the place before needs the room there later on.
  'wheels-left': { label: 'Left wheels', parts: ['wheel-rear-left', 'wheel-front-left'] },
  'wheels-right': { label: 'Right wheels', parts: ['wheel-rear-right', 'wheel-front-right'] },
};

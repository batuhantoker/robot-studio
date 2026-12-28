/** What can be said of a robot's place on the stage: how high it stands, and its job, as people have theirs. */
import type { ItemField, Kind } from '../kind';
import type { Settings } from '../types';

export interface JobSet extends Record<string, number | string> {
  from: string;
  at: string;
  to: string;
  on: string;
  speed: number;
  stand: number;
}

/** A lathe holds its bar lying down, and a robot keeps upright whatever it has. */
const reaches = ({ id, group, stands, nests }: Kind): boolean => id !== 'lathe' && !!stands && (group !== 'machines' || !!nests);
const place = (label: string, takes = reaches): ItemField => ({ type: 'item', label, start: '', takes });

/** Read as the settings of an item are. */
export const PLACE = {
  fields: {
    from: place('Takes from'),
    at: place('Loads', (kind) => kind.group === 'machines' && reaches(kind)),
    to: place('Puts on'),
    on: place('Works on', ({ surface }) => !!surface),
    speed: { type: 'number', label: 'Tool speed', hint: '100% is 0.1 m/s to sand, 0.6 to paint, 0.3 to scan', min: 10, max: 300, step: 10, start: 100, unit: '%' },
    stand: { type: 'number', label: 'Stand', hint: 'Lifts an arm up to belts and machines', min: 0, max: 1.2, step: 0.05, start: 0, unit: 'm' },
  },
} as const satisfies Pick<Kind<JobSet>, 'fields'>;

/** Between a robot and the tool it wears, in a stage from elsewhere: a stage of the user's own doesn't know tools, their arms do. */
export const WEARS = '&tool=';

/** Whether it has anything to do. */
export const hasJob = ({ from, at, to, on }: Settings = {}): boolean => !!(from || at || to || on);

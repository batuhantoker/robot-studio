/** What can be said of a robot's place on the stage: its tool, how high it stands, and its job, as people have theirs. */
import { EFFECTOR_LIST } from '../../robot/effectors/kinds';
import type { ItemField, Kind } from '../kind';
import type { Settings } from '../types';

export interface JobSet extends Record<string, number | string> {
  /** '' where it wears what arms like it do. */
  tool: string;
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

/** A bare flange, whatever arms like it wear. */
export const BARE = 'none';

/** Read as the settings of an item are. */
export const PLACE = {
  fields: {
    tool: { type: 'choice', label: 'Tool', hint: 'What it can do here hangs on that', options: [[BARE, 'None'], ...EFFECTOR_LIST.map(({ kind, label }) => [kind, label] as const)], start: '' },
    from: place('Takes from', (kind) => reaches(kind) || !!kind.brings),
    at: place('Loads', (kind) => kind.group === 'machines' && reaches(kind)),
    to: place('Puts on'),
    on: place('Works on', ({ surface, stops }) => !!(surface || stops)),
    speed: { type: 'number', label: 'Tool speed', hint: '100% is 0.1 m/s to sand, 0.6 to paint, 0.3 to scan', min: 10, max: 300, step: 10, start: 100, unit: '%' },
    stand: { type: 'number', label: 'Stand', hint: 'Lifts an arm up to belts and machines', min: 0, max: 1.2, step: 0.05, start: 0, unit: 'm' },
  },
} as const satisfies Pick<Kind<JobSet>, 'fields'>;

/** Between a robot and the tool it wears, in links from before that was a setting of its place. */
export const WEARS = '&tool=';

/** Whether it has anything to do. */
export const hasJob = ({ from, at, to, on }: Settings = {}): boolean => !!(from || at || to || on);

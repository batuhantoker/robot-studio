/** Someone who works at one place: a machine they load and unload, or a bench. */
import type { Kind } from '../kind';
import { restsFrom } from './hands/busy';
import { crafts } from './jobs/craft';
import { lives, look, moved, pace, place, says, worker } from './jobs/day';
import { type Operator, type OperatorMemory, type OperatorSet, carriesOn } from './jobs/errands';
import { tends } from './jobs/tend';
import { say } from './jobs/words';
import { bodySolid, standing } from './person';

const start = (): OperatorMemory => ({ ...worker(), raw: false, starts: false, worked: 0, next: 12, done: [] });

function works(now: Operator) {
  const { m, it: { set }, around: { layout } } = now, there = layout.items.get(set.at), machine = there?.kind.group === 'machines';
  if (m.load) return carriesOn(now);
  if (!there) {
    restsFrom(now);
    return say('blocked', 'Has no place to work');
  }
  return machine ? tends(now) : crafts(now);
}

export const operator: Kind<OperatorSet, OperatorMemory> = {
  id: 'operator',
  group: 'people',
  label: 'Operator',
  hint: 'Works at a machine or a bench',
  fields: {
    at: { type: 'item', label: 'Works at', start: '', takes: (kind) => !!kind.stands && (kind.group === 'machines' || kind.id === 'bench') },
    from: place('Takes from'),
    to: place('Brings to'),
    pace,
    look,
  },
  solids: (_it, m) => [bodySolid(m ?? standing())],
  runs: {
    start,
    step(now) {
      const { m, it: { set } } = now;
      lives(now, set.pace, () => (m.say = works(now)));
    },
    frees: () => false,
    says,
    moved,
    adapt: () => {},
  },
};

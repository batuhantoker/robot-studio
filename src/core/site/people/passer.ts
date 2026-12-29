/** Someone who walks by: from thing to thing wherever they like, or a round that is laid out. */
import type { ChoiceField, Kind } from '../kind';
import type { Say } from '../run/behaviour';
import type { Path } from '../types';
import { lives, look, moved, pace, says, worker } from './jobs/day';
import { bodySolid } from './person';
import { ABOUT, walksAbout } from './strolls/about';
import { WALKS, goesRound } from './strolls/round';
import type { Me, PasserMemory, PasserSet } from './strolls/stroller';
import { does } from './walk/walker';

const HOME: Path = [[0, 0], [4, 0], [4, 3], [0, 3]];

const start = ([a, b]: Path): PasserMemory => ({
  ...worker(a ? WALKS : ABOUT), ...(a && { at: { x: a[0], y: a[1], yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) } }), next: 1, way: 1, stay: 0, sees: '', seen: [], picks: 0, fails: 0,
});

const walks: ChoiceField = { type: 'choice', label: 'Walks', options: [['about', 'Where they like'], ['back', 'Back and forth'], ['round', 'Round and round']], start: 'back' };

function strolls(now: Me): Say {
  const { m, it: { path }, dt } = now;
  if (now.time < m.lost) {
    does(m, 'stands', dt);
    return m.say;
  }
  if (!path.length) return walksAbout(now);
  [m.strolls, m.spot] = [false, null];
  return goesRound(now);
}

export const passer: Kind<PasserSet, PasserMemory> = {
  id: 'passer',
  group: 'people',
  label: 'Passer-by',
  hint: 'Walks about and looks at things, or walks a round',
  fields: {
    walks,
    stays: { type: 'number', label: 'Looks at things for', hint: 'More or less', min: 1, max: 60, step: 1, start: 6, unit: 's', when: ['walks', 'about'] },
    stops: { type: 'number', label: 'Stops at corners for', min: 0, max: 60, step: 1, start: 0, unit: 's', when: ['walks', 'back', 'round'] },
    pace,
    look,
  },
  path: HOME,
  drawn: ['walks', 'back', 'round'],
  fresh: { walks: 'about' },
  solids: ({ path }, m) => [bodySolid(m ?? start(path))],
  runs: {
    start: ({ path }) => start(path),
    step(now) {
      const { m, it: { set } } = now;
      lives(now, set.pace, () => (m.say = strolls(now)));
    },
    frees: () => false,
    says,
    /** A round goes along with its corners. */
    moved: (now) => void (now.it.path.length || moved(now)),
    adapt: () => {},
  },
};

/** A loop of carriers that go round and round: labels are read on the way in, and each parcel gets off where its letter is. */
import { type Good, wordsOf } from '../../goods';
import type { Kind } from '../../kind';
import type { Loose } from '../../loose/make';
import type { LooseId } from '../../loose/ready';
import { isNarrow, isTaken } from '../../loose/taken';
import { capital } from '../../products/words';
import type { Now } from '../../run/behaviour';
import { FIELDS } from '../belt';
import { nextAt } from '../parts/joint';
import { join } from '../parts/ride';
import { emptyExit, moveExit } from './exits';
import { type SorterSet, planOf } from './oval';
import { refit } from './refit';
import { type Going, type SorterMemory, carry, comeOn, lostOn } from './round';
import { shape } from './shape';
import { beltOf, emptyWay, roomFor } from './takes';

/** What lies safely on a carrier: anything smaller would fall between two of them. */
const TAKES = { takes: ['parcel', 'carton', 'box', 'tote'] satisfies LooseId[], carries: ({ size }: Loose): boolean => !isNarrow(size) };
const carries = ({ what }: Good): boolean => isTaken(TAKES, what);

function going(now: Now<SorterSet, SorterMemory>): Going {
  const plan = planOf(now.it), { next } = now.around.layout;
  return { now, plan, goods: new Map(now.goods().map((g) => [g.id, g])), open: plan.exits.filter((e) => next.has(`${now.id}.${e.id}`)) };
}

export const sorter: Kind<SorterSet, SorterMemory> = {
  id: 'sorter',
  group: 'belts',
  label: 'Loop sorter',
  hint: 'Takes parcels round and drops each at its exit',
  fields: {
    exits: { type: 'number', label: 'Exits per side', min: 1, max: 6, step: 1, start: 3, unit: '' },
    apart: { type: 'number', label: 'From exit to exit', min: 1.8, max: 6, step: 0.1, start: 2.5, unit: 'm' },
    ways: { type: 'choice', label: 'Ways in', options: [['one', 'One'], ['two', 'Two']], start: 'one' },
    pace: { type: 'number', label: 'Loop speed', min: 0.5, max: 2, step: 0.1, start: 1.5, unit: 'm/s' },
    height: { ...FIELDS.height, min: 0.6 },
  },
  ...TAKES,
  ...shape,
  runs: {
    start(it) {
      const { count, length, ways, exits } = planOf(it);
      return { gone: 0, length, loads: Array<null>(count).fill(null), ways: Object.fromEntries(ways.map((w) => [w.id, emptyWay()])), exits: Object.fromEntries(exits.map((e) => [e.id, emptyExit()])), turns: 0, lost: '' };
    },
    step(now) {
      const g = going(now), { m } = now, { height, pace } = now.it.set, went = pace * now.dt;
      for (const exit of g.plan.exits) moveExit(now, m.exits[exit.id], exit, g.plan, height, g.goods);
      carry(g, went);
      for (const way of g.plan.ways) comeOn(g, way, went);
      m.lost = lostOn(g);
      for (const { id } of g.plan.ways) {
        const next = nextAt(now, id);
        if (next && !carries(next.good)) m.ways[id].refused = `${capital(wordsOf(next.good.what).many)} are too small for the loop`;
      }
    },
    room(now, port, good) {
      const plan = planOf(now.it), way = plan.ways.find((w) => w.id === port)!, free = roomFor(now, now.m.ways[port], plan, way, now.it.set.height, good);
      return carries(good) ? free : Math.min(0, free);
    },
    enter(now, good, port, over) {
      const plan = planOf(now.it);
      join(now.m.ways[port].rides, beltOf(plan, plan.ways.find((w) => w.id === port)!, now.it.set.height), good, over);
    },
    // Nobody reaches onto it while it runs.
    lay: () => null,
    frees: () => false,
    says({ loads, ways, lost }) {
      const wrong = Object.values(ways).find((w) => w.refused)?.refused ?? lost, on = loads.filter((l) => l !== null), again = on.filter((l) => l.again).length;
      if (wrong) return { state: 'blocked', text: wrong, wrong: true };
      if (!on.length) return { state: 'waits', text: 'Waits for parcels' };
      if (on.length === loads.length) return { state: 'blocked', text: 'Full, the exits don’t keep up' };
      return { state: 'works', text: `${on.length} on the loop${again ? `, ${again} ${again > 1 ? 'go' : 'goes'} round again` : ''}` };
    },
    adapt: (now) => refit(going(now)),
  },
};

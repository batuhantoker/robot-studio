/** Someone who carries things from one place to another, one at a time. */
import type { Good } from '../goods';
import type { Kind } from '../kind';
import type { Now, Say } from '../run/behaviour';
import { type WorkerMemory, lives, look, moved, pace, place, says, worker } from './jobs/day';
import { paceWith } from './jobs/heavy';
import { refusal, suited } from './jobs/suits';
import { finished } from './jobs/tend';
import { bring, fetch, stops } from './jobs/trip';
import { waits, waitsNoMore } from './jobs/wait';
import { aGood, nameOf, placeOf, say, troubles } from './jobs/words';
import { bodySolid, standing } from './person';

export interface CarrierSet extends Record<string, number | string> {
  from: string;
  to: string;
  pace: number;
  look: number;
}

type Me = Now<CarrierSet, WorkerMemory>;

/** What there is to take from an item: of a machine only what it is done with. */
const ready = (now: Me, item: string): readonly Good[] => (now.around.layout.items.get(item)!.kind.group === 'machines' ? finished(now, item) : now.around.offers(item));

function brings(now: Me): Say {
  const { m, it: { set }, around: { layout } } = now, good = now.goods()[0], name = aGood(good.what);
  if (!layout.items.has(set.to)) return stops(now, `Has nowhere to bring ${name}`);
  const no = refusal(now, set.to, [good]);
  if (no) return stops(now, no);
  const to = nameOf(layout, set.to), quick = paceWith(good, set.pace), got = bring(now, set.to, quick);
  if (got === 'none' && !m.deed) waits(now, set.to, quick);
  else if (got === 'busy') m.spot = null;
  return troubles(got, to) ?? (got === 'none' || (got === 'waits' && m.spot) ? say('waits', `Waits for room ${placeOf(layout, set.to)}`) : say('works', `Carries ${name} to ${to}`));
}

function gets(now: Me): Say {
  const { m, it: { set }, around: { layout } } = now;
  if (!layout.items.has(set.from)) return stops(now, 'Has nothing to take things from');
  if (!layout.items.has(set.to)) return stops(now, 'Has nowhere to bring things');
  const from = nameOf(layout, set.from), all = ready(now, set.from), goods = suited(now, set.to, all), got = fetch(now, set.from, goods, set.pace), no = refusal(now, set.to, all);
  if (got === 'none') waits(now, set.from, set.pace);
  if (no) return say('blocked', no);
  if (got !== 'busy') return troubles(got, from) ?? say('waits', `Waits for something from ${from}`);
  if (m.deed) waitsNoMore(now);
  const good = goods.find((g) => g.id === m.deed?.good);
  return say('works', good ? `Takes ${aGood(good.what)} from ${from}` : `Goes to ${from}`);
}

export const carrier: Kind<CarrierSet, WorkerMemory> = {
  id: 'carrier',
  group: 'people',
  label: 'Carrier',
  hint: 'Takes things from one place to another',
  fields: { from: place('Takes from'), to: place('Brings to'), pace, look },
  solids: (_it, m) => [bodySolid(m ?? standing())],
  runs: {
    start: () => worker(),
    step(now) {
      const { m, it: { set } } = now;
      lives(now, set.pace, () => (m.say = m.load ? brings(now) : gets(now)));
    },
    frees: () => false,
    says,
    moved,
    adapt: () => {},
  },
};

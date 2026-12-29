/** What keeps a robot from bringing something: what it says of itself, and of the places it can't get to. */
import { type Good, typeOf } from '../../goods';
import type { Layout } from '../../layout';
import { refusal } from '../../people/jobs/suits';
import { finished } from '../../people/jobs/tend';
import { aGood, nameOf, placeOf, say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import { holdsFor } from '../arm/holds';
import type { Arm } from '../arm/types';
import type { Chooser } from './errand';

/** The stage, as somebody sees it who thinks about what to bring. */
export const seen = (plant: Plant) => ({
  layout: plant.layout, allGoods: () => [...plant.goods.values()], places: (g: Good, i: string) => plant.places(g, i), says: (i: string) => plant.says(i), offers: (i: string) => plant.on(i).filter((g) => plant.free(g)),
});

/** Why an arm can never carry a good like this, or ''. */
export function unfit({ grip, lifts }: Pick<Arm, 'grip' | 'lifts'>, good: Good): string {
  const a = aGood(good.what);
  if (lifts !== null && good.mass > lifts) return `${a[0].toUpperCase()}${a.slice(1)} is too heavy for it`;
  return holdsFor(grip, good, typeOf(good.what).steel).length ? '' : `Its tool can’t hold ${a}`;
}

/** It doesn't get there as things are now. */
export const shut = (text: string): Say => ({ ...say('blocked', text), passing: true });

/** It doesn't get there from where it stands. */
export const lost = (text: string): Say => ({ ...say('blocked', text), elsewhere: true });

/** Why it doesn't get to a thing: as things are now, or for good. */
export function unreached({ plant, planner }: Pick<Chooser, 'plant' | 'planner'>, id: string): Say {
  const text = `Can’t reach ${nameOf(plant.layout, id)}`;
  return { ...(planner.misses(id) ? {} : shut(text)), ...lost(text) };
}

/** Why it takes none of the ways it knows: there are none, or another robot is in all of them. */
export const noWay = (text: string, passes = true): Say => (passes ? { ...shut(text), ...lost(text) } : shut('Can’t get past another robot'));

/** It gets there, but something is on every place just now. */
export const noRoom = (layout: Layout, id: string): Say => ({ ...say('waits', `Waits for room ${placeOf(layout, id)}`), room: true });

/** Why it waits, when there is nothing it could take. */
export function idle({ plant, set }: Chooser): Say {
  const around = seen(plant), { layout, layout: { items } } = plant, { from, at, to } = set, name = (id: string) => nameOf(layout, id);
  if (!items.has(from) && !items.has(at)) return say('blocked', items.has(set.on) ? 'Its tool can’t sand, paint or scan' : 'Has nowhere to take things from');
  if (!items.has(to) && !items.has(at)) return say('blocked', 'Has nowhere to put things');
  const lying = items.has(from) ? around.offers(from) : [], no = refusal({ around }, items.has(at) ? at : to, lying);
  if (no) return say('blocked', no);
  if (items.has(at)) {
    const done = finished({ around }, at);
    if (done.length) return say('blocked', items.has(to) ? refusal({ around }, to, done) || `Waits for room on ${name(to)}` : 'Has nowhere to put finished parts');
    return plant.on(at).length || lying.length ? say('waits', `Waits for ${name(at)}`) : say('waits', items.has(from) ? `Waits for a part on ${name(from)}` : 'Has nowhere to take parts from');
  }
  if (!lying.length || plant.places(lying[0], to).length) return say('waits', `Waits for something on ${name(from)}`);
  // What is wrong with a thing it tells itself.
  const its = plant.says(to);
  return its?.state === 'blocked' && !its.wrong ? say('blocked', `${name(to)} is full`) : noRoom(layout, to);
}

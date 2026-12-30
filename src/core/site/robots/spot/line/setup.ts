/** A robot at a place of a line, and what stands round it for its work alone: all that may be put elsewhere. */
import type { Transform } from '../../../../math/linear/transform';
import { changed, moved } from '../../../edit/change';
import type { Layout } from '../../../layout';
import { needsGlue } from '../../../line/crafts/glue';
import type { Body } from '../../../run/behaviour';
import type { Settings, Site, Spot } from '../../../types';
import { nozzleBy } from '../../line/fit/glued';
import { broughtBy } from '../../line/fit/shares';
import type { Place, Seeker } from '../look';

/** A robot on the stage, and what others meet of it where it stands. */
export interface Other {
  key: string;
  body(at: Spot): Body;
}

/** One that can be put at one place after another. */
export interface Hand extends Seeker, Other {
  /** How fast it works, 1 is as usual. */
  speed: number;
  /** Its own frame when it stands there. */
  stands(to: Place): Transform;
}

export interface Moved {
  at: Spot;
  /** The settings that are others then. */
  set?: Settings;
}

/** Where it stands, and its things by their ids. */
export interface Setup extends Place {
  things: Readonly<Record<string, Moved>>;
}

/** The site with a robot and its things like that. */
export function setUp(site: Site, key: string, { at, stand, things }: Setup): Site {
  const all = Object.entries(things), to = moved(site, { [key]: at, ...Object.fromEntries(all.map(([id, t]) => [id, t.at])) });
  return all.reduce((s, [id, { set }]) => (set ? changed(s, id, { set }) : s), changed(to, key, { set: { stand } }));
}

/** What only this robot has there: the conveyor that it takes panels from, and the nozzle that is the nearest to it alone. */
export function ownOf(layout: Layout, key: string, far: number): { from?: string; nozzle?: string } {
  const { site: { robots = [] } } = layout, { at, set } = robots.find((r) => r.key === key)!, from = String(set?.from), others = robots.filter((r) => r.key !== key), next = (p: Spot) => nozzleBy(layout, [p.x, p.y, 0], far)?.id, nozzle = next(at);
  const glues = (id: unknown) => broughtBy(layout, String(id)).some(needsGlue);
  return {
    ...(broughtBy(layout, from).length && !others.some((r) => r.set?.from === from) && { from }),
    ...(glues(from) && nozzle && !others.some((r) => glues(r.set?.from) && next(r.at) === nozzle) && { nozzle }),
  };
}

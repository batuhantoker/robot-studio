/** A place of a line with those who work there, as it would be with some of them elsewhere: what falls to each then, what it could do of that, and what it gets done. */
import { type Layout, layout as laidOut } from '../../../layout';
import { builtAt } from '../../../line/built';
import { type CraftId, craftOf } from '../../../line/crafts/all';
import { whatOf } from '../../../products/all';
import type { Body } from '../../../run/behaviour';
import { Plant } from '../../../run/plant';
import type { Wears } from '../../../surface/tools';
import type { Site } from '../../../types';
import type { AtLine } from '../../line/at-line';
import { Berth } from '../../line/berth';
import { piecesOf } from '../../line/fit/shares';
import { shareOf } from '../../line/shares';
import type { Feet } from '../../line/task';
import { unitsNear } from '../../line/units';
import { doesAt, wornBy } from '../../roles';
import { Planner } from '../../work/planner';
import type { Place } from '../look';
import type { Deed, There } from './can';
import type { Hand, Other } from './setup';

/** So much of what falls to it a robot gets done, and what it would take for more besides another place. */
export type Did = NonNullable<AtLine['gets']>;

export interface Crew {
  /** The place on the line. */
  on: string;
  /** Those who work there. */
  hands: readonly Hand[];
  /** All other robots on the stage. */
  others: readonly Other[];
  wears(key: string): Wears | null;
}

/** One of them where it stands, and what falls to it. */
export interface Stood extends There {
  layout: Layout;
  share: readonly Deed[];
}

/** Where a robot stands on a site, and what it takes from. */
export function placeOf({ robots = [] }: Site, key: string): Place & { from: string } {
  const { at, set } = robots.find((r) => r.key === key)!;
  return { at, stand: Number(set?.stand ?? 0), from: String(set?.from ?? '') };
}

export class Scene {
  private readonly known = new WeakMap<Site, Map<string, Did>>();

  constructor(readonly crew: Crew) {}

  /** What there is of all robots where they stand on a site, but for that one. */
  bodies(site: Site, but?: Other): Body[] {
    return [...this.crew.others, ...this.crew.hands].filter((o) => o !== but).map((o) => o.body(placeOf(site, o.key).at));
  }

  /** What that robot does to units there; null for one that has no use for them. */
  does({ arm }: Hand, layout: Layout): CraftId | null {
    return doesAt(layout, this.crew.on, wornBy(arm)) as CraftId | null;
  }

  share(site: Site, hand: Hand): readonly Deed[] {
    const { on, hands } = this.crew, layout = laidOut(site), { item, kind, it } = layout.items.get(on)!, does = this.does(hand, layout), some = hands.filter((h) => this.does(h, layout) === does), places = some.map((h) => placeOf(site, h.key));
    const feet: Feet = () => ({ all: places.map((p) => p.at), from: places.map((p) => p.from), me: some.indexOf(hand) }), { all, me } = feet();
    if (does === 'fit') return piecesOf(layout, on, feet);
    return does ? shareOf(craftOf(builtAt(layout, on), does).at, item.at, kind.stops!(it), all, me).flatMap((is, stop) => is.map((i) => ({ i, stop }))) : [];
  }

  /** `gone` are things that aren't in its way. */
  stood(site: Site, hand: Hand, gone: readonly string[] = []): Stood {
    const { on } = this.crew, { arm } = hand, plant = this.plant(site, gone), layout = laidOut(site), { item, kind, it } = layout.items.get(on)!, planner = new Planner(plant, arm);
    return { arm, planner, berth: new Berth(arm, item.at, kind.stops!(it), builtAt(layout, on), unitsNear(layout, on, arm.base.p, planner.far)), layout, share: this.share(site, hand) };
  }

  /** What each of them gets done like that, all ways worked out as they will be there. */
  gets(site: Site, hands: readonly Hand[] = this.crew.hands): ReadonlyMap<string, Did> {
    const known = this.known.get(site) ?? new Map<string, Did>(), left = hands.filter((h) => !known.has(h.key)), team = left.length ? this.plant(site).team : null;
    this.known.set(site, known);
    for (const { key, arm } of left) {
      team!.seat(key, arm);
      const one = team!.worker(key) as Partial<AtLine> | undefined;
      while (one?.isThinking && !one.gets) one.thinksOn!();
      if (one?.gets) known.set(key, one.gets);
    }
    return known;
  }

  /** What the panel is called that it puts on there. */
  what({ berth: { product } }: Stood, { i }: Deed): string {
    return whatOf(product, product.pieces[i]);
  }

  /** The stage like that, with everybody where they stand then, but without these things. */
  private plant(site: Site, gone: readonly string[] = []): Plant {
    const { crew: { hands, wears } } = this, plant = new Plant(gone.length ? { ...site, items: site.items.filter((i) => !gone.includes(i.id)) } : site);
    // What others meet of a robot hangs on how high it stands.
    for (const h of hands) h.arm.base = h.stands(placeOf(site, h.key));
    plant.robots = this.bodies(site);
    plant.team.wears = wears;
    return plant;
  }
}

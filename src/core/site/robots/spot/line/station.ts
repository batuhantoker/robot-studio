/** Better places for all who work at one place of a line, one after the other; and where they still leave something out then, with that place longer, or with units that stop there twice. */
import { problems } from '../../../check/all';
import { adjusted } from '../../../edit/lines/adjust';
import type { Robots } from '../../../edit/place';
import { into, out } from '../../../frames';
import { layout as laidOut } from '../../../layout';
import type { CraftId } from '../../../line/crafts/all';
import type { Settings, Site, Spot } from '../../../types';
import { Search } from './find';
import type { Off } from './near';
import { type Crew, Scene, placeOf } from './scene';
import { type Hand, type Setup, ownOf, setUp } from './setup';

/** So many settings of the place are worked out in full at the most. */
const FULL = 3;
/** Shares that differ by less are the same. */
const DUST = 1e-9;

/** What is better: how the place itself is set, and where robots stand with their things then, seen from the middle of it. */
export interface Found {
  on: string;
  set: Settings;
  robots: Readonly<Record<string, Setup>>;
  /** How much of what is to be done there gets done, as it was and then: 1 is all. */
  had: number;
  gets: number;
}

/** The place set like that: where units stop then, how much could be done if ways were found for all of it, and the places to try for each robot. */
interface Rough {
  set: Settings;
  site: Site;
  stops: readonly number[];
  can: number;
  offs: ReadonlyMap<string, readonly Off[]>;
}

const seen = (from: (at: Spot) => Spot, { at, stand, things }: Setup): Setup => ({ at: from(at), stand, things: Object.fromEntries(Object.entries(things).map(([id, t]) => [id, { ...t, at: from(t.at) }])) });

class Station {
  private readonly scene: Scene;

  constructor(private readonly crew: Crew, private readonly site: Site) {
    this.scene = new Scene(crew);
  }

  run(): Found | null {
    const { crew: { on }, site } = this, had = this.rate(site);
    if (had > 1 - DUST) return null;
    let best = { set: {} as Settings, site, gets: had }, left = FULL;
    for (const { set, site: now, can, offs } of this.worth()) {
      if (can < best.gets + DUST) continue;
      const to = this.inTurn(now, offs), gets = this.rate(to);
      if (gets > best.gets + DUST) best = { set, site: to, gets };
      if (gets > 1 - DUST || !--left) break;
    }
    return best.gets > had + DUST ? { on, set: best.set, robots: this.moved(best.site, best.set), had, gets: best.gets } : null;
  }

  /** What is worth working out in full: at once what promises all, the smallest change first, and after that the rest, the best first. */
  private *worth(): Generator<Rough> {
    const all: Rough[] = [];
    for (const { set, site } of this.settings()) {
      const rough = this.roughly(set, site, all);
      // More room alone is of use only where it promises more.
      if (all.some((o) => String(o.stops) === String(rough.stops) && o.can > rough.can - DUST)) continue;
      all.push(rough);
      if (rough.can > 1 - DUST) yield rough;
    }
    yield* all.filter((o) => o.can <= 1 - DUST).sort((a, b) => b.can - a.can);
  }

  /** Each craft that is done there counts the same. */
  private mean(of: (hands: readonly Hand[], does: CraftId) => number): number {
    const { scene, site, crew: { hands } } = this, by = new Map<CraftId, Hand[]>(), layout = laidOut(site);
    for (const h of hands) { const does = scene.does(h, layout); if (does) by.set(does, [...(by.get(does) ?? []), h]); }
    return [...by].reduce((n, [does, some]) => n + of(some, does), 0) / by.size;
  }

  private rate(site: Site): number {
    const did = this.scene.gets(site);
    return this.mean((hands) => { const sum = (key: 'some' | 'all') => hands.reduce((n, h) => n + (did.get(h.key)?.[key] ?? 0), 0); return sum('all') ? sum('some') / sum('all') : 1; });
  }

  /** Each that leaves something out is put where it leaves out the least, tried first as far off as the one before it. */
  private inTurn(from: Site, offs: Rough['offs']): Site {
    let site = from, last: Off[] = [];
    for (const hand of this.crew.hands) {
      const did = this.scene.gets(site, [hand]).get(hand.key), found = did && did.some < did.all && new Search(this.scene, site, hand, did).run([...last, ...(offs.get(hand.key) ?? [])]);
      if (found) [site, last] = [found.site, [found.off]];
    }
    return site;
  }

  /** The place as it is, and then as it may be set otherwise without bringing another problem, the smallest change first. */
  private settings(): Pick<Rough, 'set' | 'site'>[] {
    const { crew: { on }, site } = this, layout = laidOut(site), { kind, it } = layout.items.get(on)!, were = this.troubles(site);
    return [{ set: {}, site }, ...(kind.eases?.(it) ?? []).map((set) => ({ set, site: adjusted(layout, on, set) })).filter((o) => [...this.troubles(o.site)].every((id) => were.has(id)))];
  }

  private troubles(site: Site): Set<string> {
    const robots: Robots = new Map(this.scene.bodies(site).map(({ id, solids = [] }) => [id, { at: placeOf(site, id).at, solids }]));
    return new Set(problems(laidOut(site), robots).map((p) => p.id));
  }

  /** All places there are, or where units stop as often as in another setting those that were good there. */
  private roughly(set: Settings, site: Site, others: readonly Rough[]): Rough {
    const { scene, crew: { on, hands } } = this, { kind, it } = laidOut(site).items.get(on)!, stops = kind.stops!(it), known = others.find((o) => o.stops.length === stops.length);
    const offs = new Map<string, readonly Off[]>(), cans = new Map<CraftId, number>();
    let now = site;
    for (const hand of hands) {
      const good = new Search(scene, now, hand).roughly(known?.offs.get(hand.key));
      if (!good.length) continue;
      now = setUp(now, hand.key, good[0].setup);
      offs.set(hand.key, good.map(({ off }) => off));
      cans.set(scene.does(hand, laidOut(now))!, good[0].can);
    }
    return { set, site, stops, offs, can: this.mean((some, does) => (cans.get(does) ?? 0) / some.reduce((n, h) => n + scene.share(now, h).length, 0)) };
  }

  /** All who aren't where they would be with the place set like that alone. */
  private moved(to: Site, set: Settings): Record<string, Setup> {
    const { crew: { on, hands }, site } = this, was = adjusted(laidOut(site), on, set), now = laidOut(to), line = now.items.get(on)!.item.at, setupIn = (s: Site, hand: Hand): Setup => {
      const { items } = laidOut(s), { at, stand } = placeOf(s, hand.key), own = Object.values(ownOf(laidOut(site), hand.key, Infinity));
      return { at, stand, things: Object.fromEntries(own.map((id) => { const { item, it } = items.get(id)!; return [id, { at: item.at, set: it.set }]; })) };
    };
    return Object.fromEntries(hands.flatMap((hand) => { const is = setupIn(to, hand); return JSON.stringify(is) === JSON.stringify(setupIn(was, hand)) ? [] : [[hand.key, seen((at) => into(line, at), is)]]; }));
  }
}

/** Null where there is nothing better. */
export const betterAt = (crew: Crew, site: Site): Found | null => new Station(crew, site).run();

/** The site with all that is better there. */
export function eased(site: Site, { on, set, robots }: Found): Site {
  const now = adjusted(laidOut(site), on, set), line = laidOut(now).items.get(on)!.item.at;
  return Object.entries(robots).reduce((s, [key, setup]) => setUp(s, key, seen((at) => out(line, at), setup)), now);
}

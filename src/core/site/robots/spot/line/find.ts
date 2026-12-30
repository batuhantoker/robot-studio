/** Another place for a robot at a line, and with it for its conveyor and its nozzle, from where more gets done there. */
import { into, out } from '../../../frames';
import { layout as laidOut } from '../../../layout';
import type { Site, Spot } from '../../../types';
import { lengthOf } from '../../arm/ready';
import { HIGH } from '../look';
import { type Deed, missed, puttable } from './can';
import { type Off, type Range, round } from './near';
import { Room } from './room';
import { type Did, type Scene, type Stood, placeOf } from './scene';
import { type Hand, type Setup, ownOf, setUp } from './setup';
import { type Panel, countOf, withConveyor, withNozzle } from './things';

/** So far along the line, to it and away from it, and up and down a place is looked for (m): first in wide steps, then in small ones round the best few. */
const RANGE: Range = { x: [-1.2, 1.2], y: [-1.2, 0.9], up: [-0.4, 0.4] }, WIDE = 0.3, RISE = 0.2, SMALL = 0.15, LITTLE = 0.1, ROUND: Range = { x: [-SMALL, SMALL], y: [-SMALL, SMALL], up: [-LITTLE, LITTLE] }, FEW = 3;
/** Every so many of its spots or strokes are looked at everywhere, and all of them at so many places; and all its ways are worked out at so many at the most. */
const SOME = 3, KEPT = 8, TRIES = 5;

/** A place, and how much it and those who do the same could do then if they found their ways, the others alone, and whether it could do all that falls to it. */
interface Rough {
  off: Off;
  setup: Setup;
  can: number;
  theirs: number;
  isAll: boolean;
  panels?: readonly Panel[];
}

export interface Better {
  site: Site;
  off: Off;
}

export class Search {
  private readonly line: Spot;
  private readonly side: 1 | -1;
  private readonly far: number;
  private readonly own: ReturnType<typeof ownOf>;
  private readonly mine: readonly string[];
  private readonly isFitter: boolean;
  private readonly room: Room;
  private readonly mates: readonly Hand[];
  /** What it gets done and what the others could do, as it is or from the best place yet. */
  private least: number;
  /** What was too hard somewhere is tried first elsewhere. */
  private readonly hard = new Set<number>();
  private readonly seen = new Set<string>();
  /** What the others could do of what falls to them, by that. */
  private readonly theirs = new Map<string, number>();
  private readonly stoods = new Map<Hand, Stood>();
  private most = 0;
  private tries = 0;
  private good: Rough[] = [];
  private readonly done = new Set<Rough>();
  private best: Better | null = null;

  /** `did` is what it gets done as it is; without it all that is looked for is what could be done. */
  constructor(private readonly scene: Scene, private readonly site: Site, private readonly hand: Hand, private readonly did?: Did) {
    const { crew: { on, hands } } = scene, layout = laidOut(site), { at, set } = site.robots!.find((r) => r.key === hand.key)!, does = scene.does(hand, layout);
    this.line = layout.items.get(on)!.item.at;
    this.side = into(this.line, at).y < 0 ? -1 : 1;
    this.far = lengthOf(hand.arm, hand.arm.ready);
    this.own = ownOf(layout, hand.key, this.far);
    this.mine = Object.values(this.own);
    this.isFitter = does === 'fit';
    this.mates = hands.filter((h) => h !== hand && scene.does(h, layout) === does);
    this.least = did ? did.some + this.others(site) : -1;
    this.room = new Room(site, hand, at, scene.bodies(site, hand), this.mine, [set?.from, set?.at, set?.to, on].map(String));
  }

  /** From these places on, and close round the best of them; null where nothing is better. */
  run(offs: readonly Off[]): Better | null {
    if (this.goesOver(offs)) return this.best;
    if (this.goesOver(this.near())) return this.best;
    this.good.some((rough) => this.goes(rough));
    return this.best;
  }

  /** The places from where the most could be done if ways were found for all of it, the best first: of these, or of all there are and close round the best of them. */
  roughly(offs?: readonly Off[]): readonly Rough[] {
    this.goesOver(offs ?? this.wide());
    if (!offs && !this.good[0]?.isAll) this.goesOver(this.near());
    return this.good.slice(0, KEPT);
  }

  private near(): Off[] {
    return this.good.slice(0, FEW).flatMap(({ off }) => round(ROUND, SMALL, LITTLE, off));
  }

  /** The best few after a quick look at all, the nearest first of those that are as good. */
  private wide(): Off[] {
    const { scene, site, hand, mates } = this, best: { off: Off; can: number }[] = [], whole = [hand, ...mates].reduce((n, h) => n + scene.share(site, h).length, 0);
    for (const off of round(RANGE, WIDE, RISE)) {
      const least = best[KEPT - 1]?.can ?? -1, setup = this.freeAt(off);
      if (least >= whole) break;
      const can = setup ? this.looks(setup, least).can : -1;
      if (can <= least) continue;
      const i = best.findIndex((o) => o.can < can);
      best.splice(i < 0 ? best.length : i, 0, { off, can });
      best.length = Math.min(best.length, KEPT);
    }
    this.seen.clear();
    return best.map(({ off }) => off);
  }

  /** Off its place by that, along the line and to its own side of it. */
  private shifted(p: Spot, { x, y }: Off): Spot {
    const { line, side } = this, o = into(line, p);
    return out(line, { ...o, x: o.x + x, y: o.y + side * y });
  }

  private setupAt(off: Off): Setup {
    const { site, hand: { key }, mine } = this, { items } = laidOut(site), { at, stand } = placeOf(site, key);
    return { at: this.shifted(at, off), stand: +(stand + off.up).toFixed(2), things: Object.fromEntries(mine.map((id) => { const { item, it } = items.get(id)!; return [id, { at: this.shifted(item.at, off), set: it.set }]; })) };
  }

  /** What the others could do on a site: they stay where they are, but what falls to them hangs on who else is there. */
  private others(now: Site): number {
    const { scene, site, mates, theirs, stoods } = this;
    return mates.reduce((n, mate) => {
      const share = scene.share(now, mate), key = [mate.key, ...share.map((d) => `${d.i}.${d.stop}`)].join(), there = stoods.get(mate) ?? scene.stood(site, mate);
      stoods.set(mate, there);
      const is = theirs.get(key) ?? (this.isFitter ? share.length : share.length - missed(there, mate.speed, share).length);
      theirs.set(key, is);
      return n + is;
    }, 0);
  }

  /** How much could be done, or less than elsewhere once that is sure; or about how much after a quick look at some of it, where it is to be more than `quick`. */
  private looks(setup: Setup, quick?: number): Omit<Rough, 'off' | 'setup'> {
    const { scene, site, hand, hard, isFitter, mine, most } = this, isQuick = quick !== undefined, now = setUp(site, hand.key, setup), theirs = this.others(now), there = scene.stood(now, hand, isFitter ? mine : []), { share } = there;
    if (isFitter) {
      const panels = share.map((d) => { const what = scene.what(there, d); return { what, grasps: puttable(there, what, d.stop, isQuick) }; });
      return { can: countOf(panels) + theirs, theirs, isAll: countOf(panels) === share.length, panels };
    }
    const isHard = ({ i }: Deed) => Number(hard.has(i)), some = isQuick ? share.filter((_, i) => i % SOME === 0) : share, each = share.length / (some.length || 1);
    const left = missed(there, hand.speed, [...some].sort((a, b) => isHard(b) - isHard(a)), (share.length + theirs - (quick ?? most)) / each, isQuick);
    for (const { i } of left) hard.add(i);
    return { can: share.length - each * left.length + theirs, theirs, isAll: !left.length };
  }

  /** All ways worked out there, with its things where they have to be for that; whether it gets all done that falls to it: the rest is the others' turn. */
  private goes(rough: Rough): boolean {
    const { scene, site, hand, room, own, far, done } = this, { off, setup, panels, can, theirs } = rough, from = placeOf(site, hand.key).from;
    if (done.has(rough) || can <= this.least || this.tries === TRIES) return false;
    done.add(rough);
    let to = setup;
    if (panels) {
      const got = withConveyor(scene, site, hand, room, from, { setup, panels }), past = got && withNozzle(scene, site, hand, room, own.nozzle, far, got);
      if (!past || countOf(past.panels) + can - countOf(panels) <= this.least) return false;
      to = past.setup;
    }
    this.tries++;
    const now = setUp(site, hand.key, to), did = scene.gets(now, [hand]).get(hand.key);
    if (!did || did.some + theirs <= this.least) return false;
    this.best = { site: now, off };
    this.least = did.some + theirs;
    return did.some === did.all;
  }

  /** What would stand there; null where there is no room, or where it was looked at before. */
  private freeAt(off: Off): Setup | null {
    const { hand, seen, room } = this, setup = this.setupAt(off), key = [setup.at.x, setup.at.y, setup.stand].map((v) => v.toFixed(3)).join();
    if (seen.has(key) || setup.stand < 0 || setup.stand > HIGH || (off.up && !hand.bolted)) return null;
    seen.add(key);
    return room.isFree(setup) ? setup : null;
  }

  /** Whether it gets all done from one of these. */
  private goesOver(offs: readonly Off[]): boolean {
    for (const off of offs) {
      const setup = this.freeAt(off);
      if (!setup) continue;
      const rough: Rough = { off, setup, ...this.looks(setup) };
      if (rough.can < this.most || rough.can <= this.least) continue;
      if (rough.can > this.most) [this.most, this.good] = [rough.can, []];
      this.good.push(rough);
      if (this.did && rough.isAll && this.goes(rough)) return true;
    }
    return false;
  }
}

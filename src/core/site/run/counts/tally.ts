/** Counts how a site runs: what came in and went out, what left each thing, and what each did with its time. */
import type { Good } from '../../goods';
import type { Placed } from '../../layout';
import { hasJob } from '../../robots/fields';
import type { Plant } from '../plant';
import { isPerson } from './leads';
import { KEPT, type Lately, MARK, Past } from './past';

/** How long a good takes is the mean of so many, the last that went out. */
const LATEST = 10;
/** The time between fewer parts says little yet. */
export const FEW = 3;
/** The next one is overdue after so many times the usual wait. */
const OVERDUE = 1.5;

const isBad = ({ done }: Good): boolean => done.includes('rejected');

const takesOut = (p?: Placed): boolean => !!p?.kind.takesOut?.(p.it);
/** Goods only come from it, as from Parts in, or only go there, as to Parts out. */
export const isStart = (p?: Placed): boolean => !!p && p.ports.length > 0 && p.ports.every(({ way }) => way === 'out');
export const isEnd = (p?: Placed): boolean => !!p && (takesOut(p) || (p.ports.length > 0 && p.ports.every(({ way }) => way === 'in')));
/** It goes on by itself; a gate only answers to others. */
const goesOn = ({ kind }: Placed): boolean => !!kind.runs && kind.group !== 'building' && kind.group !== 'storage';

export class Tally {
  /** Goods that came in, went out and were turned down since the start. */
  came = 0;
  went = 0;
  turned = 0;
  /** Whether anything there runs, and the seconds since the start for which something did: an empty site has nothing to count. */
  runs = false;
  time = 0;
  private readonly things = new Map<string, Past>();
  /** Goods on their way: what brought them in, and when. */
  private readonly way = new Map<string, { by: string; at: number }>();
  /** How long the last ones took. */
  private readonly took: number[] = [];
  /** Things a robot without a job has taken goods from, or set them down on: nothing else tells that it leads there. */
  private readonly robots = new Set<string>();
  /** Goods that count as out, and still lie on what will take them away. */
  private readonly out = new Set<string>();
  /** Goods that were turned down, by what, and how many came to a thing that hadn't been. */
  private down = new Past();
  private readonly strict = new Set<string>();
  private readonly fine = new Map<string, number>();
  /** The last mark passed. */
  private k = 0;

  constructor(private readonly plant: Pick<Plant, 'time' | 'layout' | 'says' | 'on'>) {}

  /** Goods that came in and are neither out nor turned down, the first to come in first. */
  get onTheWay(): string[] {
    return [...this.way.keys()];
  }

  /** Seconds from in to out; null before one has gone out. */
  get takes(): number | null {
    return this.took.length ? this.took.reduce((a, b) => a + b) / this.took.length : null;
  }

  /** Parts an hour, over all the places where they go out; those that were turned down don't count. */
  get rate(): number {
    const ends = [...this.plant.layout.items].filter(([, p]) => isEnd(p)).map(([id]) => ({ id, parts: this.of(id).parts }));
    return 3600 * ends.reduce((sum, { id, parts }) => sum + this.sound(id) * (parts < FEW ? parts && parts / this.time : this.flow(id)), 0);
  }

  hasRobot(id: string): boolean {
    return this.robots.has(id);
  }

  turnsDown(id: string): boolean {
    return this.strict.has(id);
  }

  /** The share of what came to a thing that hadn't been turned down: 0 where only such goods go, and while none has come. */
  sound(id: string): number {
    const all = this.of(id).parts + (takesOut(this.plant.layout.items.get(id)) ? 0 : this.plant.on(id).length);
    return all && Math.min(1, (this.fine.get(id) ?? 0) / all);
  }

  /** Parts a second that are turned down. */
  get lost(): number {
    return this.turned && this.down.lately(this.k).left / Math.min(this.time, KEPT);
  }

  /** How a thing did in the last ten minutes, or in so many seconds of them. */
  of(id: string, seconds?: number): Lately {
    return (this.things.get(id) ?? new Past()).lately(this.k, seconds);
  }

  /** Parts a second that leave a thing, by the time between them; one that is overdue counts with the time it has been waited for. */
  flow(id: string): number {
    const { parts, every, gaps, last } = this.of(id), open = this.plant.time - last, late = every === null || open > OVERDUE * every;
    return parts && (gaps + Number(late)) / ((every ?? 0) * gaps + (late ? open : 0));
  }

  /** The site has changed: what is still there keeps its count. */
  refit(): void {
    const { items, site } = this.plant.layout, there = new Set([...items.keys(), ...(site.robots ?? []).filter((r) => hasJob(r.set)).map((r) => r.key)]);
    for (const kept of [this.things, this.robots, this.strict, this.fine]) for (const id of [...kept.keys()]) if (!there.has(id)) kept.delete(id);
    for (const id of there) if (!this.things.has(id)) this.things.set(id, new Past());
    this.runs = there.size > items.size || [...items.values()].some(goesOn);
  }

  clear(): void {
    [this.came, this.went, this.turned, this.time, this.k] = [0, 0, 0, 0, 0];
    for (const kept of [this.things, this.way, this.robots, this.out, this.strict, this.fine]) kept.clear();
    this.took.length = 0;
    this.down = new Past();
  }

  /** Everything has moved on by `dt` seconds. */
  step(dt: number): void {
    const k = Math.floor(this.plant.time / MARK), on = k > this.k, { items } = this.plant.layout;
    this.k = k;
    if (this.runs) this.time += dt;
    for (const [id, past] of this.things) {
      const say = this.plant.says(id);
      // Whoever waits with something in their hands waits for room, too.
      if (say) past.does(say.state === 'waits' && (say.room || (isPerson(items.get(id)) && this.plant.on(id).length)) ? 'blocked' : say.state, dt);
      if (on) past.mark(k);
    }
    if (on) this.down.mark(k);
  }

  /** A good is new on the site. */
  made(good: Good): void {
    if (good.on) this.comes(good, good.on);
  }

  /** A good goes into other hands: to an item, or to the robot `by` that key. */
  passes(good: Good, on: string | null, by: string | null): void {
    const at = by ? good.on : good.by && on, robot = by ?? good.by;
    if (at && !this.things.has(robot!)) this.robots.add(at);
    if (on && !isBad(good)) this.fine.set(on, (this.fine.get(on) ?? 0) + 1);
    if (good.by) this.passed(good, good.by);
    this.leaves(good);
    this.out.delete(good.id);
    if (!on || !takesOut(this.plant.layout.items.get(on))) return;
    this.passed(good, on);
    this.ends(good);
    this.out.add(good.id);
  }

  private leaves(good: Good): void {
    const { id, on } = good, since = this.way.get(id), bad = isBad(good);
    if (!on) return;
    // It lay there from the start.
    if (!since && !bad) return this.comes(good, on);
    if (since?.by !== on) this.passed(good, on);
    if (since && bad) {
      this.turned++;
      this.strict.add(on);
      this.down.pass(this.plant.time, good, this.plant.layout.items.get(on)!);
      this.way.delete(id);
    }
  }

  /** A good is gone. While the site `runs` it has gone out, or was used up; else someone changed the site under it. */
  gone(good: Good, runs: boolean): void {
    if (this.out.delete(good.id)) return;
    if (runs) this.leaves(good);
    if (runs && good.on && isEnd(this.plant.layout.items.get(good.on))) this.ends(good);
    this.way.delete(good.id);
  }

  /** One that came in is out. */
  private ends(good: Good): void {
    const since = this.way.get(good.id);
    if (!since) return;
    this.way.delete(good.id);
    this.went++;
    this.took.push(this.plant.time - since.at);
    if (this.took.length > LATEST) this.took.shift();
  }

  private comes(good: Good, by: string): void {
    this.came++;
    this.way.set(good.id, { by, at: this.plant.time });
    this.passed(good, by);
  }

  private passed(good: Good, id: string): void {
    this.things.get(id)?.pass(this.plant.time, good, this.plant.layout.items.get(id));
  }
}

/** Does the job of a robot that hasn't come yet while a stage is run ahead. Nobody sees that, so it needs no arm, only the time one takes. */
import { armPart } from '../../../build/parts/table';
import { CAD } from '../../file/write';
import type { Good } from '../../goods';
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import { topOf } from '../../solids';
import type { Pose, Spot } from '../../types';
import type { JobSet } from '../fields';
import { type Task, alike, handy, inTurn, tasks } from './errand';
import { nextOn } from './ways';

/** To get somewhere and take hold or let go there an arm takes so long, and so much more for every metre: one that works behind a fence, and one that is made to work beside people (s). */
const QUICK = [0.9, 1.1], CAREFUL = [0.6, 1.9];
/** How far one gets that nobody has measured (m). */
const REACH = 1.2;
/** It looks for the next one so often (s). */
const LOOKS = 0.5;
const IDLE = say('waits', 'Looks for something to do');

const apart = (a: Pose, b: Pose): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** A good, where it lies, and all places where it could go, the best first. */
export interface Next {
  task: Task;
  good: Good;
  lies: Pose;
  places: readonly Pose[];
}

/** That, once it is there, and all that lay beside it where it was when it was taken: by now a full pallet may stand there. */
export interface Brought extends Next {
  left: readonly Good[];
}

/** What else an item carries, as it lies there on the stage. */
export const beside = (plant: Plant, item: string, good: Good): Good[] => plant.on(item).filter((g) => g !== good).map((g) => ({ ...g, on: null, at: { ...plant.poseOf(g) } }));

export class StandIn {
  says: Say = IDLE;
  /** Is told what it has brought. */
  sees: ((did: Brought) => void) | null = null;
  private pause = 0;
  /** What it is about, and whether it has that in its hands. */
  private now: Next | null = null;
  private holds = false;
  private left: readonly Good[] = [];
  /** The goods it saw at its last look, and where. */
  private seen: ReadonlyMap<Good, Pose> = new Map();
  private readonly pace: readonly number[];
  private readonly reach: number;
  /** Where its hand is, and where that goes back to while it waits. */
  private here: Pose;
  private readonly home: Pose;

  constructor(readonly plant: Plant, private readonly key: string, private readonly at: Spot, readonly set: JobSet, entry = '') {
    const { speeds, foot } = armPart(entry.slice(CAD.length)) ?? {};
    this.pace = speeds && !speeds.cobot ? QUICK : CAREFUL;
    this.reach = foot?.reach ?? REACH;
    this.here = this.home = { ...at, z: 1 };
  }

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    if (this.now && !this.holds) this.holds = this.gets(this.now);
    else if (this.now && this.brings(this.now)) this.holds = false;
    if (this.now && this.holds) return this.goes(this.now.places[0], this.now.task);
    this.now = this.next();
    [this.says, this.pause] = this.now ? [say('works', this.now.task.text(this.now.good)), 0] : [IDLE, LOOKS];
    if (this.now) this.goes(this.now.lies, this.now.task);
    else this.returns();
  }

  /** The end of its work: what is in its hands is there at once, or back where it was. */
  ends(): void {
    if (!this.now || !this.holds || this.brings(this.now)) return;
    const { good, lies, task: { from } } = this.now;
    if (!this.plant.put(good, from, lies)) this.plant.drop(good);
  }

  /** The first good that has lain still since the last look and has a place where it goes. */
  next(): Next | null {
    const { plant, at: { x, y }, seen } = this, now = new Map<Good, Pose>();
    this.seen = now;
    for (const task of tasks(this)) {
      const [good] = inTurn(plant, [x, y], task), places = good ? this.places(good, task.to) : [];
      if (!places.length) continue;
      const lies = { ...plant.poseOf(good) }, was = seen.get(good);
      now.set(good, lies);
      if (was && alike(was, lies)) return { task, good, lies, places };
    }
    return null;
  }

  /** On a conveyor those first that an arm there reaches best. */
  private places(good: Good, to: string): Pose[] {
    const { plant, at, reach } = this, all = plant.places(good, to);
    return plant.layout.items.get(to)!.kind.group === 'belts' ? handy(all, [at.x, at.y], reach) : all;
  }

  /** An arm goes as high as the next pallet will be stacked that a truck brings there. */
  private goes(to: Pose, { from, to: on }: Task): void {
    const { pace: [starts, metre], here, plant: { layout } } = this, next = [from, on].flatMap((id) => nextOn(layout, id)).map(topOf);
    this.pause = starts + metre * (apart(here, to) + 2 * Math.max(0, ...next.map((top) => top - Math.max(here.z, to.z))));
    this.here = to;
  }

  private returns(): void {
    const { here, home, pace: [, metre] } = this, k = Math.min(1, LOOKS / metre / (apart(here, home) || 1)), to = (a: number, b: number) => a + k * (b - a);
    this.here = { ...home, x: to(here.x, home.x), y: to(here.y, home.y), z: to(here.z, home.z) };
  }

  /** False when it isn't there any more. */
  private gets({ task: { from }, good, lies }: Next): boolean {
    if (good.on !== from || !alike(this.plant.poseOf(good), lies)) return false;
    if (this.sees) this.left = beside(this.plant, from, good);
    return this.plant.take(good, null, this.key);
  }

  /** False while there is no room for it. */
  private brings(now: Next): boolean {
    const { plant } = this, { task: { to }, good } = now, places = this.places(good, to);
    if (!places.length || !plant.put(good, to, places[0])) return false;
    if (plant.layout.items.get(to)!.kind.group === 'machines') plant.tell(to, 'start');
    this.sees?.({ ...now, places, left: this.left });
    return true;
  }
}

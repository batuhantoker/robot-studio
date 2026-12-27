/** Does the job of a robot that hasn't come yet while a stage is run ahead. Nobody sees that, so it needs no arm, only the time one takes. */
import { armPart } from '../../../build/parts/table';
import { CAD } from '../../file/write';
import type { Good } from '../../goods';
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Pose, Spot } from '../../types';
import { type JobSet, WEARS } from '../fields';
import { type Task, alike, inTurn, tasks } from './errand';

/** To get somewhere and take hold or let go there an arm takes so long, and so much more for every metre: one that works behind a fence, and one that is made to work beside people (s). */
const QUICK = [1.2, 0.5], CAREFUL = [2.4, 0.8];
/** It looks for the next one so often (s). */
const LOOKS = 0.5;
const IDLE = say('waits', 'Looks for something to do');

/** A good, where it lies, and all places where it could go, the best first. */
export interface Next {
  task: Task;
  good: Good;
  lies: Pose;
  places: readonly Pose[];
}

export class StandIn {
  says: Say = IDLE;
  /** Is told what it has brought. */
  sees: ((did: Next) => void) | null = null;
  private pause = 0;
  /** What it is about, and whether it has that in its hands. */
  private now: Next | null = null;
  private holds = false;
  /** The goods it saw at its last look, and where. */
  private seen: ReadonlyMap<Good, Pose> = new Map();
  private readonly pace: readonly number[];
  /** Where its hand is. */
  private here: Pose;

  constructor(readonly plant: Plant, private readonly key: string, private readonly at: Spot, readonly set: JobSet, entry = '') {
    const speeds = armPart(entry.split(WEARS)[0].slice(CAD.length))?.speeds;
    this.pace = speeds && !speeds.cobot ? QUICK : CAREFUL;
    this.here = { ...at, z: 1 };
  }

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    if (this.now && !this.holds) this.holds = this.gets(this.now);
    else if (this.now && this.brings(this.now)) this.holds = false;
    if (this.now && this.holds) return this.goes(this.now.places[0]);
    this.now = this.next();
    [this.says, this.pause] = this.now ? [say('works', this.now.task.text(this.now.good)), 0] : [IDLE, LOOKS];
    if (this.now) this.goes(this.now.lies);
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
      const [good] = inTurn(plant, [x, y], task), places = good ? plant.places(good, task.to) : [];
      if (!places.length) continue;
      const lies = { ...plant.poseOf(good) }, was = seen.get(good);
      now.set(good, lies);
      if (was && alike(was, lies)) return { task, good, lies, places };
    }
    return null;
  }

  private goes(to: Pose): void {
    const { here, pace: [starts, metre] } = this;
    this.pause = starts + metre * Math.hypot(here.x - to.x, here.y - to.y, here.z - to.z);
    this.here = to;
  }

  /** False when it isn't there any more. */
  private gets({ task: { from }, good, lies }: Next): boolean {
    return good.on === from && alike(this.plant.poseOf(good), lies) && this.plant.take(good, null, this.key);
  }

  /** False while there is no room for it. */
  private brings(now: Next): boolean {
    const { plant } = this, { task: { to }, good } = now, places = plant.places(good, to);
    if (!places.length || !plant.put(good, to, places[0])) return false;
    if (plant.layout.items.get(to)!.kind.group === 'machines') plant.tell(to, 'start');
    this.sees?.({ ...now, places });
    return true;
  }
}

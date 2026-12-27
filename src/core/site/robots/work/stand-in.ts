/** Does the job of a robot that hasn't come yet while a stage is run ahead. Nobody sees that, so it needs no arm, only the time one takes. */
import type { Good } from '../../goods';
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Pose, Spot } from '../../types';
import type { JobSet } from '../fields';
import { type Task, alike, inTurn, tasks } from './errand';

/** An arm takes about so long for each good, and this looks for the next one so often (s). */
const TAKES = 8, LOOKS = 0.5;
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
  /** The goods it saw at its last look, and where. */
  private seen: ReadonlyMap<Good, Pose> = new Map();

  constructor(readonly plant: Plant, private readonly key: string, private readonly at: Spot, readonly set: JobSet) {}

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    const next = this.next(), did = !!next && this.brings(next);
    [this.says, this.pause] = did ? [say('works', next.task.text(next.good)), TAKES] : [IDLE, LOOKS];
    if (did) this.sees?.(next);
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

  /** It is there at once; false when it can't be. */
  private brings({ task: { from, to }, good, lies, places: [place] }: Next): boolean {
    const { plant, key } = this;
    if (!plant.take(good, null, key)) return false;
    if (plant.put(good, to, place)) {
      if (plant.layout.items.get(to)!.kind.group === 'machines') plant.tell(to, 'start');
      return true;
    }
    if (!plant.put(good, from, lies)) plant.drop(good);
    return false;
  }
}

/** Does the job of a robot that hasn't come yet while a stage is run ahead. Nobody sees that, so it needs no arm, only the time one takes. */
import type { Good } from '../../goods';
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Pose, Spot } from '../../types';
import type { JobSet } from '../fields';
import { alike, inTurn, tasks } from './errand';

/** An arm takes about so long for each good, and this looks for the next one so often (s). */
const TAKES = 8, LOOKS = 0.5;
const IDLE = say('waits', 'Looks for something to do');

export class StandIn {
  says: Say = IDLE;
  private pause = 0;
  /** The goods it saw at its last look, and where. */
  private seen: ReadonlyMap<Good, Pose> = new Map();

  constructor(readonly plant: Plant, private readonly key: string, private readonly at: Spot, readonly set: JobSet) {}

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    const text = this.brings();
    [this.says, this.pause] = text ? [say('works', text), TAKES] : [IDLE, LOOKS];
  }

  /** The first good that lies still and has a place where it goes is there at once. Says what that was. */
  private brings(): string {
    const { plant, key, at: { x, y }, seen } = this, now = new Map<Good, Pose>();
    this.seen = now;
    for (const task of tasks(this)) {
      const [good] = inTurn(plant, [x, y], task), { from, to } = task, [place] = good ? plant.places(good, to) : [];
      if (!place) continue;
      const lies = plant.poseOf(good), was = seen.get(good);
      now.set(good, { ...lies });
      if (!was || !alike(was, lies) || !plant.take(good, null, key)) continue;
      if (plant.put(good, to, place)) {
        if (plant.layout.items.get(to)!.kind.group === 'machines') plant.tell(to, 'start');
        return task.text(good);
      }
      if (!plant.put(good, from, lies)) plant.drop(good);
    }
    return '';
  }
}

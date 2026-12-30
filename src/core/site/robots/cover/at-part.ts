/** An arm that stands at a part: that part as it sees it, with its tool never behind it nor through it. */
import type { Plant } from '../../run/plant';
import { type Finish, finishOf } from '../../surface/finishes';
import type { Arm, Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import { Passer } from '../moves/passer';
import { Over } from './over';
import type { Side } from './side';

export abstract class AtPart extends Passer {
  finish: Finish;
  protected over: Over | null = null;
  /** Who stood near it when that was made. */
  private by = '';
  /** Where it can make room, but for what is behind the part. */
  private before: { of: readonly Stop[]; side: Side; all: readonly Stop[] } | null = null;

  constructor(plant: Plant, key: string, public set: JobSet, arm: Arm, mates: () => readonly Passer[], q?: readonly number[]) {
    super(plant, key, arm, mates, q);
    this.finish = finishOf(arm.covers!, set.speed / 100);
  }

  override moved(arm: Arm, isNew?: boolean): void {
    this.over = null;
    super.moved(arm, isNew);
  }

  /** What each dot of the part gets from it; null until that is known. */
  get coat(): readonly number[] | null {
    return this.over?.course.isReady ? this.over.coat : null;
  }

  /** What holds the part it is to work on, and that. */
  protected get job() {
    const there = this.plant.layout.items.get(this.set.on);
    return { there, patch: there?.kind.surface?.(there.it) };
  }

  /** The part as this arm sees it; null where there is none. */
  protected part(): Over | null {
    const { arm, planner, gap, finish, near, job: { there, patch } } = this;
    if (near !== this.by) [this.by, this.over] = [near, null];
    return (this.over ??= there && patch ? new Over(arm, patch, there.item.at, finish, (poses) => planner.isClear(poses, { gap }) && this.passesIn(poses)) : null);
  }

  protected override hasRoom(stop: Stop): boolean {
    return super.hasRoom(stop) && this.part()?.side.isBefore(stop.out[0]) !== false;
  }

  protected override mayGo(leg: Leg): boolean {
    return this.part()?.side.isOutside(leg) !== false;
  }

  protected override get asides(): readonly Stop[] {
    const of = super.asides, side = this.part()?.side;
    if (side && (this.before?.of !== of || this.before.side !== side)) this.before = { of, side, all: of.filter((s) => side.isBefore(s.out[0])) };
    return side ? this.before!.all : of;
  }
}

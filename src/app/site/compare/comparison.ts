/** Which arm does the job of a robot best: the cheapest that may be able to do it are tried first, and more when they are asked for. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { partsOf, totalOf } from '../../../core/cost/robot';
import type { Total } from '../../../core/cost/types';
import { EFFECTOR_KINDS } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { layout } from '../../../core/site/layout';
import type { Need } from '../../../core/site/robots/spot/needs';
import type { Site } from '../../../core/site/types';
import { STRETCH } from '../trial/counts';
import type { Shelf } from '../trial/open';
import { type Arm, armsIn, doesOf, toolOf } from './arms';
import type { Aside } from './aside/aside';
import type { Tried, Unable } from './tried';

/** So many are tried before it stops to ask, and on a phone, where each takes longer and has to come through the air. */
export const MANY = 12, FEW = 5;

export interface Listed extends Arm {
  /** With its tool: how high it has to stand isn't known yet. */
  cost: Total;
  /** To load it. */
  megabytes: number;
  /** Left out while nobody has asked for it. */
  goes?: 'waits' | 'runs' | Tried | { fails: string };
}

export interface Compared {
  /** As it was when it was asked about. */
  site: Site;
  shelf: Shelf;
  /** The place whose job it is, what that is, and what they all hold things with. */
  key: string;
  does: string;
  tool: EffectorKind;
  /** Null until that is worked out, and a text where there is no job to do. */
  needs: Need[] | string | null;
  /** Those that may be able to do it, the cheapest first. */
  arms: Listed[];
  /** Those that can't, as their figures show. */
  out: Unable[];
  /** So many are tried before it stops to ask. */
  many: number;
}

const middle = ({ low, high, unpriced }: Total): number => (unpriced ? Infinity : (low + high) / 2);

export const triedIn = ({ arms }: Compared): Tried[] => arms.flatMap(({ goes }) => (typeof goes === 'object' && 'arm' in goes ? [goes] : []));
export const busyIn = ({ arms }: Compared): Listed[] => arms.filter(({ goes }) => goes === 'waits' || goes === 'runs');

/** Those that come next, `here` before all others. */
export function nextIn({ arms, many }: Compared, here: string | null = null): Listed[] {
  const left = arms.filter((a) => !a.goes);
  return [...left.filter((a) => a.id === here), ...left.filter((a) => a.id !== here)].slice(0, many);
}

export class Comparison {
  /** Null while nobody has asked. */
  now: Compared | null = null;

  constructor(private readonly aside: Pick<Aside, 'ask' | 'stop'>, private readonly changed: () => void, private readonly many = MANY) {}

  /** `here` is the arm that has the job now. */
  async start(site: Site, shelf: Shelf, key: string, here: string | null): Promise<void> {
    this.aside.stop();
    const { entry = '', set } = site.robots!.find((r) => r.key === key)!, tool = toolOf(entry, shelf.own), arms = armsIn(shelf);
    const its: Compared = { site, shelf, key, tool, does: doesOf(layout(site), set), needs: null, arms: [], out: [], many: this.many };
    this.now = its;
    this.changed();
    const job = await this.aside.ask('job', { site, key, tool, arms: arms.map((a) => a.id) }, shelf).catch((e: Error) => e.message);
    if (this.now !== its) return;
    if (typeof job === 'string') its.needs = `That didn’t work out: ${job}`;
    else if (!job.needs.length) its.needs = 'Nothing comes that it could take.';
    else {
      its.needs = job.needs;
      its.out = arms.filter((a) => job.out[a.id]).map(({ id, title }) => ({ arm: id, title, why: job.out[id] }));
      its.arms = this.listed(arms.filter((a) => !job.out[a.id]), its);
    }
    this.more(here);
  }

  /** The next ones. */
  more(here: string | null = null): void {
    const its = this.now;
    if (!its) return;
    for (const a of nextIn(its, here)) void this.tries(its, a);
    this.changed();
  }

  /** Once more, one that didn’t load. */
  again(a: Listed): void {
    if (this.now) void this.tries(this.now, a);
    this.changed();
  }

  /** Leaves it at those that have been tried by now. */
  rest(): void {
    this.aside.stop();
    for (const a of this.now ? busyIn(this.now) : []) delete a.goes;
    this.changed();
  }

  end(): void {
    this.aside.stop();
    this.now = null;
    this.changed();
  }

  private listed(arms: readonly Arm[], { tool, shelf }: Compared): Listed[] {
    const sizes = new Map(shelf.robots.map((r) => [r.id, r.size_mb ?? 0])), { label } = EFFECTOR_KINDS[tool];
    const all = arms.map((a): Listed => ({ ...a, megabytes: sizes.get(a.id)!, cost: totalOf(partsOf({ arm: a.id, title: a.title, tool: { kind: tool, label, size: armFit(a.id)!.size }, stand: 0 })) }));
    // Where nothing is known of either, the difference isn't a number.
    return all.sort((a, b) => middle(a.cost) - middle(b.cost) || a.title.localeCompare(b.title));
  }

  private async tries(its: Compared, a: Listed): Promise<void> {
    const { site, shelf, key, tool, needs } = its, goes = (now: Listed['goes']) => {
      a.goes = now;
      if (this.now === its) this.changed();
    };
    a.goes = 'waits';
    goes(await this.aside.ask('arm', { site, key, arm: a.id, tool, needs: needs as Need[], minutes: STRETCH }, shelf, () => goes('runs')).catch((e: Error) => ({ fails: e.message })));
  }
}

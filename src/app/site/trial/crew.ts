/** The robots of a stage that isn't shown: they stand where it has them, and those with a job get to work as the app has them do. */
import { rodrigues } from '../../../core/math/linear/mat3';
import type { Transform } from '../../../core/math/linear/transform';
import { lengthOf } from '../../../core/site/robots/arm/ready';
import { canMeet } from '../../../core/site/robots/moves/neighbour';
import type { Seeker } from '../../../core/site/robots/spot/look';
import type { Plant } from '../../../core/site/run/plant';
import type { Spot } from '../../../core/site/types';
import { boltedAt } from '../../../scene/viewport/stand';
import type { RobotSession } from '../../robots/session';
import { raise } from '../../robots/stand';
import { bodyOf } from '../robots';
import { type Hand, handOf } from '../work/hand';

export interface Member {
  key: string;
  session: RobotSession;
  /** Its own frame on the stage. */
  at: Transform;
  /** Null for one without a job, or that can't do it. */
  hand: Hand | null;
}

/** A robot stands there, so high up (m): its own frame on the stage. */
export function stood(session: RobotSession, { x, y, yaw }: Spot, stand: number): Transform {
  raise(session, stand);
  return { R: rodrigues([0, 0, 1], yaw), p: [x, y, -session.assembly.floorZ] };
}

/** What is known of one that can be put at one place after another; a text where it can't do anything. */
export function seekerOf(session: RobotSession, at: Spot): Seeker | string {
  const base = stood(session, at, 0), hand = handOf(session, base);
  return typeof hand === 'string' ? hand : { arm: hand.arm, foot: boltedAt(session.assembly), up: base.p[2], bolted: session.base === 'fixed' };
}

/** Those that stand too far off to meet any of these, whatever they do. */
function farFrom(keys: readonly string[], all: readonly { key: string; hand: Hand | string | null }[]): string[] {
  const arms = all.flatMap(({ key, hand }) => (hand && typeof hand !== 'string' ? [{ key, arm: hand.arm, far: lengthOf(hand.arm, hand.arm.ready) }] : [])), its = arms.filter((a) => keys.includes(a.key));
  return its.length ? arms.filter((a) => !its.some((one) => canMeet(one.arm, one.far, a.arm, a.far))).map((a) => a.key) : [];
}

/** `sessions` has the robots that have come, by their places. Where `only` some of them are tried out, somebody stands in for those that never meet one of them, which is much quicker. */
export function crewOn(plant: Plant, sessions: ReadonlyMap<string, RobotSession>, only?: readonly string[]): Member[] {
  const there = (plant.layout.site.robots ?? []).flatMap(({ key, at, set }) => {
    const session = sessions.get(key);
    return session ? [{ key, spot: at, session, at: stood(session, at, Number(set?.stand ?? 0)) }] : [];
  });
  plant.robots = there.map(({ key, spot, session }) => bodyOf(key, session, spot));
  const all = there.map((r) => ({ ...r, hand: (plant.team.jobOf(r.key) && handOf(r.session, r.at)) || null })), far = only ? farFrom(only, all) : [];
  if (far.length) plant.team.goesWithout(far);
  return all.filter(({ key }) => !far.includes(key)).map(({ key, session, at, hand }) => {
    if (typeof hand === 'string') plant.team.dismiss(key, hand);
    else if (hand) plant.team.seat(key, hand.arm);
    return { key, session, at, hand: typeof hand === 'string' ? null : hand };
  });
}

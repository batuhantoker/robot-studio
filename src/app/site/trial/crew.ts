/** The robots of a stage that isn't shown: they stand where it has them, and those with a job get to work as the app has them do. */
import { rodrigues } from '../../../core/math/linear/mat3';
import type { Transform } from '../../../core/math/linear/transform';
import type { Plant } from '../../../core/site/run/plant';
import type { Spot } from '../../../core/site/types';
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

/** `sessions` has the robots that have come, by their places. */
export function crewOn(plant: Plant, sessions: ReadonlyMap<string, RobotSession>): Member[] {
  const there = (plant.layout.site.robots ?? []).flatMap(({ key, at, set }) => {
    const session = sessions.get(key);
    return session ? [{ key, spot: at, session, at: stood(session, at, Number(set?.stand ?? 0)) }] : [];
  });
  plant.robots = there.map(({ key, spot, session }) => bodyOf(key, session, spot));
  return there.map(({ key, session, at }) => {
    const hand = plant.team.jobOf(key) && handOf(session, at);
    if (typeof hand === 'string') plant.team.dismiss(key, hand);
    else if (hand) plant.team.seat(key, hand.arm, hand.own(session.home));
    return { key, session, at, hand: typeof hand === 'string' ? null : hand };
  });
}

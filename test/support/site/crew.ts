/** A ready-made stage with robots of the library at work on it, as the app puts them there. Only where the pack is. */
import { raise } from '@/app/robots/stand';
import type { RobotSession } from '@/app/robots/session';
import { type Hand, handOf } from '@/app/site/work/hand';
import { rodrigues } from '@/core/math/linear/mat3';
import type { EffectorKind } from '@/core/robot/schema/types';
import { out } from '@/core/site/frames';
import { READY, siteOf } from '@/core/site/ready/all';
import { WEARS } from '@/core/site/robots/fields';
import { standSolids } from '@/core/site/robots/stand';
import type { Worker } from '@/core/site/robots/work/worker';
import { Plant } from '@/core/site/run/plant';
import type { Settings, Site, Spot } from '@/core/site/types';
import { boltedAt } from '@/scene/viewport/stand';
import { fromLibrary } from '../built';

export interface Member {
  key: string;
  session: RobotSession;
  hand: Hand;
  worker: Worker;
}

/** A ready-made stage as it opens; `first` is false where the library lacks the robot that is the first choice there. */
export const opened = (id: string, first = true): Site => siteOf(READY.find((r) => r.id === id)!, 'x', id, () => first);

/** After `warm` seconds that the stage ran ahead; `more` of the same robot stand and work elsewhere. */
export async function crewed(all: Site, warm: number, ...more: { at: Spot; set: Settings }[]): Promise<{ plant: Plant; crew: Member[] }> {
  const first = all.robots!.find((r) => r.entry)!, [robot, tool] = first.entry!.replace('cad:', '').split(WEARS);
  const robots = [first, ...more].map(({ at, set }, i) => ({ key: i ? `r${i + 1}` : first.key, at, set: set! })), plant = new Plant({ ...all, robots });
  const sessions = await Promise.all(robots.map(() => fromLibrary(robot, tool as EffectorKind)));
  plant.robots = robots.map(({ key, at, set }, i) => {
    const high = Number(set.stand ?? 0);
    raise(sessions[i], high);
    return { id: key, x: at.x, y: at.y, r: 0.5, solids: standSolids(boltedAt(sessions[i].assembly), high).map((s) => ({ ...s, at: { ...out(at, s.at), z: s.at.z } })) };
  });
  plant.team.standsIn(() => { for (let t = 0; t < warm; t++) plant.advance(1); });
  plant.team.findsWork();
  const crew = robots.map(({ key, at }, i): Member => {
    const session = sessions[i], hand = handOf(session, { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, -session.assembly.floorZ] }) as Hand;
    plant.team.seat(key, hand.arm, hand.own(session.home));
    return { key, session, hand, worker: plant.team.worker(key)! };
  });
  return { plant, crew };
}

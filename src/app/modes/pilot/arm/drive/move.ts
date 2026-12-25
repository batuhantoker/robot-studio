/** What a frame asks of the joints of an arm in Pilot, and how far they get with it. */
import type { Vec3 } from '../../../../../core/math/linear/vec';
import type { Stop } from '../../../../../core/solvers/ik/servo';
import type { Jog } from '../../../../collision/jog';
import type { RobotSession } from '../../../../robots/session';
import type { ArmTool } from '../tool';
import type { WayHome } from './home';

export interface ArmMove {
  /** Where they go; null to stay. */
  to: number[] | null;
  /** Where a move and a turn have no room together, this goes before the rest: the move, or the turn giving way to it. */
  first: number[] | null;
  turning: boolean;
  stop: Stop;
  /** Held off what stands under the tool. */
  surface: boolean;
}

/** What an arm that is bolted down and one that rides on a robot each do in their own way. */
export interface Ways {
  /** Where the keys and the pad want the tool to go: away from the camera, to its left and up, each -1 to 1. */
  asks(): Vec3;
  /** As far toward a pose as there is room. */
  jog(s: RobotSession, from: number[], to: number[]): Jog;
  home: WayHome;
}

/** Take the joints from `from` as far as there is room. */
export function carry(ways: Ways, tool: ArmTool, s: RobotSession, from: number[], { to, first }: ArmMove): Jog {
  if (!to) return { q: from, contact: null };
  const whole = ways.jog(s, from, to);
  if (!whole.contact || !first) return whole;
  const part = ways.jog(s, from, first), rest = ways.jog(s, part.q, to);
  // None for that alone either: from now on the other goes first.
  if (part.contact && tool.aim) tool.gives = !tool.gives;
  return { q: rest.q, contact: part.contact ?? rest.contact };
}

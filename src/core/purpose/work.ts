/** What a purpose asks of the robot built for it, for the checks to put in words. */
import type { Work } from '../build/checks/types';
import type { PartsInfo } from '../build/choices';
import type { RobotBuild } from '../build/recipe';
import { EFFECTOR_KINDS } from '../robot/effectors/kinds';
import type { EffectorKind } from '../robot/schema/types';
import { PURPOSES, type PurposeId } from './table';

/** "an orbital sander" */
export function named(kind: EffectorKind): string {
  const name = EFFECTOR_KINDS[kind].label.toLowerCase();
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

/** Whether a tool does this work: one of those it asks for, or anything that grips when things only have to be moved. */
export function toolSuits(purpose: PurposeId, kind: EffectorKind): boolean {
  const { tools, work } = PURPOSES[purpose];
  return tools.includes(kind) || (work === 'move' && EFFECTOR_KINDS[kind].grips);
}

/** Whether an arm can: with a tool of the studio's, with the gripper it came with, or with nothing on it. */
export function armSuits(purpose: PurposeId, arm: string, info: Pick<PartsInfo, 'grips' | 'takes'>): boolean {
  const { tools, work } = PURPOSES[purpose];
  return info.takes(arm) || tools.includes('flange') || (work === 'move' && info.grips(arm));
}

/** Undefined for a robot nobody gave a purpose. */
export function workOf({ purpose, arm, tool }: RobotBuild, info: Pick<PartsInfo, 'grips' | 'takes'>): Work | undefined {
  if (!purpose) return undefined;
  const { doing, tools, pushes, load, goal } = PURPOSES[purpose], [least, , most] = load.is!;
  const own = !info.takes(arm), suits = own ? armSuits(purpose, arm, info) : toolSuits(purpose, tool ?? 'flange');
  return {
    doing,
    push: pushes ? [least!, most!] : null,
    tool: suits || !tools.length || tools.includes('flange') ? null : { takes: named(tools[0]), has: own ? 'the tool its arm came with' : tool ? named(tool) : 'no tool' },
    low: goal === 'pallet',
  };
}

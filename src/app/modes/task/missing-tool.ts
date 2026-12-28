/** Why Pick & place is off for a robot, in the words its panel shows. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { EFFECTOR_KINDS } from '../../../core/robot/effectors/kinds';
import { bodyFor } from '../../robots/body';
import type { RobotSession } from '../../robots/session';
import { twinToolIssue } from '../../robots/tools/fitted';
import type { LibraryEntry } from '../../state/types';

const fits = (id: string) => !!armFit(id) || !!ownTool(id);

export function missingTool(s: RobotSession | null, library: LibraryEntry[]): string {
  const kind = s?.fitted ?? s?.spec?.effector, build = library.find((e) => e.id === s?.id)?.build;
  const tool = kind ? EFFECTOR_KINDS[kind] : null, menu = `Build → ${build ? 'Tool' : 'End effector'}`;
  if (s?.spec && s.rigs[0] === null) {
    const twin = library.find((e) => e.id === s.id)?.twin;
    return (twin && twinToolIssue(twin)) ?? 'Nothing on the flange. Choose a gripper under Build → End effector.';
  }
  if (tool && !s!.grips) return `${/^[aeiou]/i.test(tool.label) ? 'An' : 'A'} ${tool.label.toLowerCase()} cannot hold anything. Choose a gripper under ${menu}.`;
  if (s?.prosthesis) return 'A hand on its own has no arm to reach with.';
  const fixed = s && fixedTool(build?.arm ?? s.id);
  if (fixed) return `This arm carries a ${fixed}, which cannot hold anything.`;
  if (build) return `This robot has no gripper. Choose one under ${menu}.`;
  if (s && !s.spec && !fits(s.id)) return bodyFor(s).parts.some((p) => p.kind === 'arm') ? 'This robot has no hand or gripper to hold anything with.' : 'This robot has no arm to pick with.';
  return `This ${s?.category === 'humanoid' ? 'robot' : 'arm'} has no gripper. Fit one under Build → End effector.`;
}

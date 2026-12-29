/** The tool of a robot: what it can do on the stage hangs on that. */
import { EFFECTOR_KINDS, EFFECTOR_LIST, isEffectorKind } from '../../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../../core/robot/schema/types';
import { BARE, PLACE } from '../../../../core/site/robots/fields';
import { wearsOf } from '../../../../core/site/surface/tools';
import { h } from '../../../dom/h';
import type { Skill } from '../../../stage/scene-robots/controls';
import type { Desk } from '../../desk';
import type { Part } from '../picked';
import { type Options, menu } from './menu';
import { rowOf } from './row';

/** Those that do something on the stage. */
const USEFUL: Options = [[BARE, 'None'], ...EFFECTOR_LIST.filter(({ kind, grips }) => grips || wearsOf(kind)).map(({ kind, label }) => [kind, label] as const)];

/** Those to choose from, with the one it wears whatever that is. */
export const offered = (wears: EffectorKind | null): Options => (!wears || USEFUL.some(([kind]) => kind === wears) ? USEFUL : [...USEFUL, [wears, EFFECTOR_KINDS[wears].label]]);

/** What to do about a robot that can't work here as it is, and where to change the tool of one that has it built in. */
export function asks({ does, tool, built }: Skill): string {
  if (built) return does ? 'You can change its tool under Build.' : 'To work here it needs a tool that holds things, sands, paints, scans or welds. You can choose one under Build.';
  return does || tool === undefined ? '' : 'With a tool that holds things, sands, paints, scans or welds it can work here.';
}

export function toolRow({ robots }: Pick<Desk, 'robots'>): Part {
  let key = '', all: Options = USEFUL;
  const list = menu('Tool', all, (v) => robots.equip(key, isEffectorKind(v) ? v : null)), row = rowOf(PLACE.fields.tool, list.el), text = h('p.site-hint');
  return {
    el: h('div.site-fields', {}, row, text),
    update({ robot }) {
      const skill = robot ? robots.skill(robot.key) : null, tool = skill?.tool, says = skill ? asks(skill) : '';
      key = robot?.key ?? '';
      this.el.hidden = tool === undefined && !says;
      row.hidden = tool === undefined;
      text.hidden = !says;
      text.textContent = says;
      if (tool === undefined) return;
      const next = offered(tool);
      if (next.length !== all.length || next.at(-1)![0] !== all.at(-1)![0]) list.offer(next);
      all = next;
      list.set(tool ?? BARE);
    },
  };
}

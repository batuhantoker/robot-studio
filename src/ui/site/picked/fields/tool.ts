/** For a robot that has nothing to hold things with: it can't be given a job before it has a tool for it. */
import { EFFECTOR_KINDS } from '../../../../core/robot/effectors/kinds';
import { h } from '../../../dom/h';
import type { Desk } from '../../desk';
import type { Part } from '../picked';

export function toolRow({ robots }: Pick<Desk, 'robots'>): Part {
  let key = '';
  const { kind, label } = EFFECTOR_KINDS.vacuum_pad, text = h('p.site-hint'), give = h('button.tb', { title: EFFECTOR_KINDS.vacuum_pad.use, onclick: () => robots.equip(key, kind) }, `Give it a ${label.toLowerCase()}`);
  return {
    el: h('div.site-tool', {}, text, give),
    update({ robot }) {
      const tool = robot ? robots.skill(robot.key)?.tool : null;
      key = robot?.key ?? '';
      this.el.hidden = tool !== 'fits' && tool !== 'lacks';
      give.hidden = tool !== 'fits';
      text.textContent = `To work here it needs a tool that holds things.${tool === 'lacks' ? ' You can choose one under Build.' : ''}`;
    },
  };
}

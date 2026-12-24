/** Everything that can be put on the stage, in groups. */
import { GROUPS } from '../../../core/site/kinds';
import { h } from '../../dom/h';
import type { Desk } from '../desk';

export const addPane = (desk: Desk): HTMLElement => h('div.site-add', {}, ...GROUPS.filter((g) => g.kinds.length).flatMap((g) => [
  h('div.cap.mu', {}, g.label), h('div.row', {}, ...g.kinds.map((k) => h('button.tb', { title: k.hint, onclick: () => desk.add(k.id) }, k.label))),
]));

/** What can be done with all that is picked: turn it, copy it, take it off the stage. */
import { COPY, TRASH, TURN } from '../../builder/parts/icons';
import { h } from '../../dom/h';
import { ICON, icon } from '../../widgets/icons';
import type { Desk } from '../desk';
import { FULL, beforeGap, copied, mayTurn, turned } from './edits';
import { keyed } from './keyed';
import type { Part } from './picked';

export interface Act {
  label: string;
  icon: string;
  title: string;
  off: boolean;
  run(): void;
}

/** Turn, Copy and Delete for things and robots, and why one of them is off. */
export function actsOn({ store, site, robots }: Pick<Desk, 'store' | 'site'> & { robots: Pick<Desk['robots'], 'cap'> }, ids: readonly string[]): [turn: Act, copy: Act, del: Act] {
  const { plant } = site, { layout } = plant, { items, robots: standing = [] } = store.state.site;
  const things = ids.flatMap((id) => layout.items.get(id) ?? []), bots = ids.length - things.length, more = things.filter(({ kind }) => !kind.single).length;
  const many = ids.length > 1, may = mayTurn(layout, ids), last = !things.length && bots === standing.length;
  const why = items.length + more > FULL ? `This stage is full: it holds ${FULL} things`
    : standing.length + bots > robots.cap() ? `The stage holds up to ${robots.cap()} robots`
      : more + bots ? '' : `There is one ${things[0]?.kind.label.toLowerCase()} at most`;
  return [
    {
      label: 'Turn', icon: TURN, off: !may, title: may ? keyed('A quarter turn to the left', 'R') : 'Joined pieces keep their turn',
      run() {
        const next = turned(plant.layout, ids, Math.PI / 2);
        if (next !== plant.layout.site) site.change(next);
      },
    },
    {
      label: 'Copy', icon: COPY, off: !!why, title: why || keyed(many ? 'The same once more' : bots ? 'Another robot like it' : 'Another one like it', '⌘D'),
      run() {
        const as = new Map(standing.flatMap(({ key }) => { const there = site.standing(key); return there ? [[key, there]] : []; }));
        const { site: next, ids: copies } = copied(plant.layout, ids, as);
        if (!copies.length) return;
        site.change(next);
        site.pick(...copies);
      },
    },
    {
      label: things.length ? 'Delete' : 'Take off', icon: things.length ? TRASH : ICON.close, off: last,
      title: last ? 'One robot always stays' : keyed(many ? 'Take them off the stage' : 'Take it off the stage', 'Delete'),
      run() {
        const before = beforeGap(plant.layout, ids);
        site.remove(...ids);
        if (before.length) site.pick(...before);
      },
    },
  ];
}

export function actRow(desk: Desk): Part {
  let acts: Act[] = [];
  // The second click of a double one isn't meant for the piece that is picked next.
  const all = [0, 1, 2].map((i) => h('button.tb', { onclick: (e: MouseEvent) => (i < 2 || e.detail < 2) && acts[i].run() }, icon(TURN), h('span')));
  return {
    el: h('div.site-acts', { role: 'group', 'aria-label': 'What to do with it' }, ...all),
    update({ ids }) {
      acts = actsOn(desk, ids);
      acts.forEach(({ label, icon: sign, title, off }, i) => {
        const b = all[i], [ico, text] = b.children;
        if (text.textContent !== label) {
          text.textContent = label;
          ico.innerHTML = sign;
        }
        b.title = title;
        b.disabled = off;
      });
    },
  };
}

/** For a robot with a job: the place where it does that best, and other arms in its place. */
import { h } from '../../dom/h';
import { reveal } from '../../shell/reveal';
import { icon } from '../../widgets/icons';
import type { Desk } from '../desk';
import { SIGN } from '../icons/signs';
import type { Part } from '../picked/picked';

export const BEST = 'Try places and heights round its job, and put it where it does it best';

/** Puts a robot there, and says what came of it. */
export async function toBest({ site, trials, note, see }: Pick<Desk, 'site' | 'trials' | 'note' | 'see'>, key: string): Promise<void> {
  const { says, moved } = await trials.place(key);
  note(says, moved ? { label: 'Undo', run: () => site.undo() } : undefined);
  if (moved) see(key);
}

export function triesRow(desk: Pick<Desk, 'site' | 'trials' | 'note' | 'see'>): Part {
  const { trials } = desk;
  let key = '';
  const text = h('span'), place = h('button.tb', { title: BEST, onclick: () => void toBest(desk, key) }, icon(SIGN.aim), text);
  const compare = h('button.tb', { title: 'What other arms would make here, and what they cost', onclick: () => { trials.compare(key); reveal('analysis'); } }, icon(SIGN.compare), h('span', {}, 'Compare arms'));
  return {
    el: h('div.site-acts', { role: 'group', 'aria-label': 'What can be tried out for it' }, place, compare),
    update({ robot }) {
      key = robot?.key ?? '';
      this.el.hidden = !key || !trials.can(key);
      const looks = !!trials.looking;
      place.disabled = looks;
      text.textContent = looks && trials.looking === key ? 'Looking…' : 'Best place';
    },
  };
}

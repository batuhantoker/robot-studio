/** For a robot with a job: the place where it does that best, and other arms in its place. */
import type { Came, Places } from '../../../app/site/compare/places';
import { h } from '../../dom/h';
import { reveal } from '../../shell/reveal';
import { icon } from '../../widgets/icons';
import type { Desk } from '../desk';
import { SIGN } from '../icons/signs';
import type { Part } from '../picked/picked';

export const BEST = 'Try places and heights round its job, and put it where it does it best';
export const BETTER = 'Try other places and heights for the robots, each with its conveyor and glue nozzle, and put them where they get the most done';

export const FREE = 'Try other places and heights for every robot that gets stuck, now or later, and put each where it gets to everything';

/** What a button says while places are looked for. */
export function looking({ looking: now }: Pick<Places, 'looking'>): string {
  const { at = [], through = 0, share } = now ?? {}, far = share === undefined ? at.length > 1 && `${through} of ${at.length}` : `${Math.floor(100 * share)}%`;
  return far ? `Looking… ${far}` : 'Looking…';
}

type Trying = Pick<Desk, 'site' | 'trials' | 'note' | 'see'>;

/** Says what came of it, and shows it. */
async function shown({ site, note, see }: Trying, came: Promise<Came>): Promise<void> {
  const { says, moved } = await came;
  note(says, moved.length ? { label: 'Undo', run: () => site.undo() } : undefined);
  if (moved.length) see(...moved);
}

/** Puts a robot there. */
export const toBest = (desk: Trying, key: string): Promise<void> => shown(desk, desk.trials.places.place(key));
/** Puts robots that can't do their job to where they can. */
export const toFree = (desk: Trying, keys: readonly string[]): Promise<void> => shown(desk, desk.trials.places.free(...keys));
/** The same for all who work at these places of a line. */
export const toBetter = (desk: Trying, ons: readonly string[]): Promise<void> => shown(desk, desk.trials.places.ease(...ons));

export function triesRow(desk: Trying): Part {
  const { trials, trials: { places } } = desk;
  let key = '';
  const text = h('span'), place = h('button.tb', { onclick: () => void toBest(desk, key) }, icon(SIGN.aim), text);
  const compare = h('button.tb', { title: 'What other arms would make here, and what they cost', onclick: () => { trials.compare(key); reveal('analysis'); } }, icon(SIGN.compare), h('span', {}, 'Compare arms'));
  return {
    el: h('div.site-acts', { role: 'group', 'aria-label': 'What can be tried out for it' }, place, compare),
    update({ robot }) {
      key = robot?.key ?? '';
      this.el.hidden = !key || !places.can(key);
      if (this.el.hidden) return;
      const isAlone = !places.lineOf(key);
      [place.title, place.disabled, compare.hidden] = [isAlone ? BEST : BETTER, !!places.looking, !trials.can(key)];
      text.textContent = places.isFor(key) ? looking(places) : isAlone ? 'Best place' : 'Best places';
    },
  };
}

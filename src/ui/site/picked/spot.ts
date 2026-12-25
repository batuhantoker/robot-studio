/** Where a thing or a robot stands and how it is turned, to the centimetre. */
import { LIMITS } from '../../../core/site/saved';
import type { Spot } from '../../../core/site/types';
import { h } from '../../dom/h';
import type { Desk } from '../desk';
import { putAt } from './edits';
import { numberBox } from './fields/box';
import { degrees, fixed, shown, yawOf } from './numbers';
import type { Part } from './picked';
import type { Pull } from './pull';

/** An arrow key goes as far as it does on the stage (m). A turn goes degree by degree, and with Shift as far as the knob there does. */
const BY = 0.1, KNOB = 15;

/** Far out the second decimal would no longer fit. */
const metre = (v: number) => fixed(v, Math.abs(v) < 100 ? 2 : 1);

export function spotRow({ site }: Desk, pull: Pull): Part {
  let id = '', at: Spot = { x: 0, y: 0, yaw: 0 };
  const near = (v: number) => Math.min(Math.max(v, -LIMITS.far), LIMITS.far);
  const typed = (to: Partial<Spot>) => {
    const { layout } = site.plant, next = putAt(layout, id, { ...at, ...to });
    if (next !== layout.site) site.change(next);
  };
  const stepped = (to: Partial<Spot>) => {
    const [one, there] = [id, (at = { ...at, ...to })];
    pull.to((from) => putAt(from, one, there));
  };
  const metres = (axis: 'x' | 'y', sign: string) => numberBox({
    name: `${sign} in metres`, title: 'Metres from the middle of the floor', sign,
    take: (v) => typed({ [axis]: near(v) }),
    step: (by) => stepped({ [axis]: near(+(at[axis] + by * BY).toFixed(4)) }),
  });
  const x = metres('x', 'X'), y = metres('y', 'Y'), turn = numberBox({
    name: 'Turned by, in degrees', title: 'How far it is turned', unit: '°',
    take: (v) => typed({ yaw: yawOf(v) }),
    step: (by) => stepped({ yaw: yawOf(degrees(at.yaw) + (Math.abs(by) > 1 ? Math.sign(by) * KNOB : by)) }),
  });
  return {
    el: h('div.site-row.spot', { role: 'group', 'aria-label': 'Spot' }, h('span', {}, 'Spot'), x.el, y.el, turn.el),
    update({ ids, thing, robot }) {
      const there = (thing || robot) && site.standing(ids[0]);
      this.el.hidden = !there;
      if (!there) return;
      [id, at] = [ids[0], there.at];
      x.show(metre(at.x));
      y.show(metre(at.y));
      turn.show(shown(degrees(at.yaw)));
    },
  };
}

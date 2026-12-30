/** The mill's part on its screen, from above, as someone in front of the machine sees it. */
import { GOODS } from '../../../../core/site/loose/ready';
import type { Program } from '../../../../core/site/machines/cnc/program';
import type { Shown } from '../cnc/plot';

const [L, W] = GOODS.blank.size;

export const onScreen = (program: Program): Shown => ({
  id: 'mill', program, scale: 2.05,
  at: ([x, y]) => [y * 1000, -x * 1000],
  part(c) {
    c.fillRect(-L * 500, -W * 500, L * 1000, W * 1000);
    c.strokeRect(-L * 500, -W * 500, L * 1000, W * 1000);
  },
});

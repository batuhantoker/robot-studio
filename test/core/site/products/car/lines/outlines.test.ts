/** How far past the outline of a panel something is; that these are the panels as they are drawn is checked where they are drawn. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { behind, flank } from '@/core/site/products/car/body/path';
import { past } from '@/core/site/products/car/lines/outlines';
import { LINES } from '@/core/site/products/car/lines/side';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';

const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
const LEFT: PanelId[] = ['door-front-left', 'door-rear-left', 'windows-left'], ROUND: PanelId[] = ['roof', 'bonnet', 'tailgate', 'bumper-front', 'bumper-rear'];

describe('past the outline of a panel', () => {
  it('is less than nothing where it is held, and more where the next one is', () => {
    for (const id of [...LEFT, ...ROUND]) expect(past(id, PANELS[id].hold.p), id).toBeLessThan(-0.1);
    for (const [id, next] of [['door-front-left', 'door-rear-left'], ['door-rear-left', 'door-front-left'], ['tailgate', 'bumper-rear'], ['bumper-front', 'bonnet'], ['roof', 'bonnet']] as const) expect(past(id, PANELS[next].hold.p), id).toBeGreaterThan(0.1);
  });

  it('is nothing on the line between two of them, and grows as far as one goes', () => {
    for (const t of [0.1, 0.5, 0.9]) {
      const [x, , z] = LINES.doors(t);
      const is = (id: string, at: Vec3, far: number) => expect(Math.abs(past(id, at)! - far), `${id} at ${t}`).toBeLessThan(0.01);
      for (const id of ['door-front-left', 'door-rear-left']) is(id, LINES.doors(t), 0);
      for (const by of [0.05, -0.05]) [['door-front-left', -by] as const, ['door-rear-left', by] as const].forEach(([id, far]) => is(id, flank(x + by, z), far));
    }
  });

  it('knows a rear door is cut out for the wheel, and that a light goes from lamp to lamp over the tailgate', () => {
    expect([past('door-rear-left', flank(-1.1, 0.75))! < 0, past('door-rear-left', flank(-1.1, 0.25))! > 0.1]).toEqual([true, true]);
    expect([past('bumper-rear', behind(0, 0.7))! < 0, past('bumper-rear', behind(0, 0.58))! > 0.05]).toEqual([true, true]);
  });

  it('is the same on the right', () => {
    for (const id of LEFT) for (const p of [flank(0.1, 0.5), flank(-0.9, 0.9)]) expect(past(id.replace('left', 'right'), flip(p))).toBe(past(id, p));
    for (const id of ROUND) expect(past(id, flip(PANELS['door-front-left'].hold.p))).toBeCloseTo(past(id, PANELS['door-front-left'].hold.p)!, 9);
  });

  it('is not known of what has none', () => {
    for (const id of ['floor', 'wheel-front-left', 'side-left'] as const) expect(past(id, [0, 0, 0])).toBeNull();
  });
});

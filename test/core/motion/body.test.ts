/** An arm mounted on a base reads as one, wherever it points. */
import { describe, expect, it } from 'vitest';
import type { Limb } from '@/core/chain/limbs/types';
import type { Chain, ChainJoint } from '@/core/chain/model/types';
import { identityTransform, translation } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { bodyOf } from '@/core/motion/body';

/** A limb of three hinges about y, from `at` along `way`. */
function limb(name: string, first: number, at: Vec3, way: Vec3, extra: Partial<Limb> = {}): Limb {
  const joints: ChainJoint[] = [0, 1, 2].map((k) => ({ name: `${name}_${k}`, type: 'hinge', fixed: translation(k ? way : at), axis: [0, 1, 0], limits: [-3, 3], q0: 0 }));
  const chain: Chain = { name, base: identityTransform(), joints, tip: translation(way), masses: [], gravity: [0, 0, -9.81] };
  return { name, chain, index: [first, first + 1, first + 2], ...extra };
}

const legs = [['FL_foot', 0.3, 0.2], ['FR_foot', 0.3, -0.2], ['RL_foot', -0.3, 0.2], ['RR_foot', -0.3, -0.2]].map(([name, x, y], i) => limb(name as string, 3 * i, [x as number, y as number, 0.5], [0, 0, -0.16]));

describe('a dog with an arm on its back', () => {
  it.each([
    ['straight up, as many arms are drawn', [0, 0, 0.3]],
    ['hanging over the front, as low as the feet', [0.12, 0, -0.18]],
    ['off to its right', [0, -0.3, 0]],
  ] as [string, Vec3][])('with the arm %s', (_, way) => {
    const mounted = limb('left_finger', 12, [0, 0, 0.6], way, { role: 'arm' }), q = Array(15).fill(0);
    const body = bodyOf({ joints: [], limbs: [...legs, mounted] }, q, 'legged');
    expect(body.parts.map((p) => p.kind)).toEqual(['leg', 'leg', 'leg', 'leg', 'arm']);
    expect(body.labels[4]).toBe('Arm');
    expect(body.parts[4].shoulder).toEqual([0, 0, 0.6]);
    // The arm's own names say nothing about the dog's sides.
    expect(body.forward).toEqual(bodyOf({ joints: [], limbs: legs }, q, 'legged').forward);
    expect(body.labels.slice(0, 4)).toEqual(bodyOf({ joints: [], limbs: legs }, q, 'legged').labels);
  });

  it('counts the rods of its linkage as the same arm', () => {
    const main = limb('tool0', 12, [0, 0, 0.6], [0, 0, 0.3], { role: 'arm' }), rod = limb('lever', 15, [0, 0, 0.6], [0.1, 0, 0.05], { role: 'arm' });
    const body = bodyOf({ joints: [], limbs: [...legs, main, rod] }, Array(18).fill(0), 'legged');
    expect(body.parts.filter((p) => p.kind === 'arm').map((p) => [p.label, p.limb, p.limbs])).toEqual([['Arm', 4, [4, 5]]]);
  });
});

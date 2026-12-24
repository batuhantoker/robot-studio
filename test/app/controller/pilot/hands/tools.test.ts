/** Tools that run on a humanoid's hands: each on its own, whichever hand is being moved. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Hands } from '@/app/controller/pilot/hands/hands';
import { HandTools } from '@/app/controller/pilot/hands/tools';
import type { RobotSession } from '@/app/robots/session';
import type { Viewport } from '@/scene/viewport/viewport';

/** A robot whose left hand is bare and whose right one carries a tool that runs, or both do. */
function hands(...labels: (string | null)[]) {
  const powers = labels.map(() => 0);
  const rigs = labels.map((label, i) => label && { run: { label, set: (power: number) => void (powers[i] = power) }, tool: { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 } });
  const chain = { base: { p: [0, 0, 0], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, joints: [], tip: { p: [0, 0, 1], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] } };
  const session = { rigs, limbs: labels.map(() => ({ chain, index: [] })) } as unknown as RobotSession;
  const viewport = { overlay: new THREE.Group(), bystanders: new THREE.Group(), sceneryHit: () => null, supportBelow: () => 0 } as unknown as Viewport;
  const tools = new HandTools(viewport, () => {});
  tools.enter(session, { limb: (side: number) => side } as unknown as Hands);
  return { tools, powers, work: () => { for (let i = 0; i < 60; i++) tools.work([], 1 / 60); } };
}

describe('tools on a humanoid\'s hands', () => {
  it('run on the hand that has one, and leave the other its grip', () => {
    const { tools, powers, work } = hands(null, 'Weld');
    expect([tools.toggle(0), tools.toggle(1)]).toEqual([false, true]);
    work();
    expect(powers[1]).toBe(1);
    expect(tools.state(0)).toMatchObject({ running: false });
    expect(tools.state(1)).toMatchObject({ runs: 'Weld', running: true });
  });

  it('go on while the other hand is at work', () => {
    const { tools, powers, work } = hands('Glue', 'Weld');
    tools.toggle(0);
    tools.toggle(1);
    work();
    tools.toggle(1);
    work();
    expect(powers).toEqual([1, 0]);
  });

  it('stop when Pilot is left', () => {
    const { tools, powers, work } = hands('Glue', 'Weld');
    tools.toggle(0);
    work();
    tools.exit();
    expect(powers).toEqual([0, 0]);
    expect(tools.state(0)).toMatchObject({ running: false });
  });
});

/** Driving through a stage that was built while the arm moves too: nothing of the robot goes into what stands there. */
import { describe, expect, it } from 'vitest';
import { scrapes } from '@/app/collision/scenery';
import type { RobotSession } from '@/app/robots/session';
import type { Vec3 } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';
import type { Item } from '@/core/site/types';
import { type Parts, stageBuilt, stageFromLibrary } from '../../../../support/built';
import { pack } from '../../../../support/pack';
import { item, site } from '../../../../support/site/made';
import { FRAME } from '../../../../support/studio';

const HUSKY: Parts = ['armor-husky', 'ur5e', 'parallel'], B2: Parts = ['armor-unitree-b2', 'armor-unitree-z1', 'parallel'];
/** Close enough round it that it meets something whichever way it goes. */
const ROUND = [item('bench-1', 2.2, 0.3), item('belt-1', 0.2, 1.9, 0, { length: 3 }), item('mill-1', -2.8, -0.4), item('bollard-1', 1.1, -1.4), item('rack-1', -0.6, -2.5, Math.PI / 2), item('column-1', 1.3, 1.1)];

async function driving(parts: Parts | string, items: Item[] = ROUND) {
  const stage = await (typeof parts === 'string' ? stageFromLibrary(parts) : stageBuilt(...parts)), { studio, store, play } = stage, s = stage.s as RobotSession, { pilot } = studio;
  studio.site.change({ ...store.state.site, items: site(...items).items });
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built' }, mode: 'pilot' });
  studio.viewport.setSurroundings(store.state.surroundings);
  play(1);
  const touches = () => scrapes(studio.check.placed([{ key: store.state.activeKey, session: s, q: studio.bus.latest!.q, body: null, running: false }]), studio.viewport.site.shelf.things!.all()).map((t) => `${t.part} in ${t.id}`);
  return { ...stage, pilot, touches };
}

describe.skipIf(!pack)('a robot that drives', () => {
  it.each<[Parts | string, number]>([[HUSKY, 3], [B2, 3], ['armor-unitree-g1', 5]])('as %s goes into nothing, whatever it is told (%i)', async (parts, seed) => {
    const { pilot, play, touches } = await driving(parts), rand = rng(seed), met = new Set<string>();
    expect(touches()).toEqual([]);
    let far = 0, held = 0;
    for (let t = 0; t < 40; t += 0.5) {
      pilot.running = rand() < 0.5;
      pilot.steer(rand() * 2 - 1, rand() < 0.3 ? 0 : rand() * 2 - 0.6);
      pilot.nudge([0, 1, 2].map(() => Math.round(rand() * 2 - 1)) as Vec3);
      for (let i = 0; i < 0.5 / FRAME; i++) {
        play(1);
        for (const m of touches()) met.add(m);
        held += Number(pilot.blocked);
      }
      far = Math.max(far, Math.hypot(pilot.pose.x, pilot.pose.y));
    }
    expect([...met]).toEqual([]);
    expect(far).toBeGreaterThan(0.3);
    expect(held).toBeGreaterThan(10);
  });
});

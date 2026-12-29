/** Robots of the library without the shapes that are only looked at: lighter, and in everything else the same. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fetchRobotFiles } from '@/app/library/catalog';
import { compileRobots } from '@/app/robots/compile/open';
import { withArm } from '@/cad/assembly/mjcf/attach';
import { armSeat, plateUnder } from '@/core/build/mount';
import { armPart, basePart } from '@/core/build/parts/table';
import { eachContact } from '@/physics/collision/contacts';
import { lowestOf } from '@/physics/collision/floor';
import { readGeoms, readMesh } from '@/physics/extract/geoms';
import type { ModelHandle } from '@/physics/model/handle';
import { JOINT, OBJ, arrays, state } from '@/physics/runtime/arrays';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { inWorker, workerHere } from './in-worker';

/** What would end up in the browser's console. */
const says = vi.spyOn(console, 'warn').mockImplementation(() => {});

const robot = (id: string) => robots.find((r) => r.id === id)!;

/** One robot, or an arm on a base. */
async function filesOf(id: string): Promise<{ files: Map<string, Map<string, Uint8Array>>; entry: string }> {
  const [on, arm] = id.split(' on ').reverse(), base = robot(on), own = await fetchRobotFiles(base);
  if (!arm) return { files: new Map([[on, own]]), entry: `${on}/${base.xml}` };
  const deck = basePart(on)!, foot = armPart(arm)!, at = { x: 0, y: 0, yaw: 0 }, up = '../'.repeat(base.xml.split('/').length);
  const built = withArm(own, base.xml, { file: `${up}${arm}/${robot(arm).xml}`, body: foot.foot.body, onto: deck.deck.body, at: armSeat(deck, foot, at), plate: plateUnder(deck, foot, at) });
  return { files: new Map([[arm, await fetchRobotFiles(robot(arm))], [on, built]]), entry: `${on}/${base.xml}` };
}

/** Poses spread over the joints' ranges, the same every time. */
function* poses(h: ModelHandle, count: number) {
  const m = arrays(h.model);
  for (let n = 0; n < count; n++) {
    yield Array.from(m.qpos0, (v, adr) => {
      const j = Array.from(m.jnt_qposadr).lastIndexOf(adr), turns = j >= 0 && (m.jnt_type[j] === JOINT.hinge || m.jnt_type[j] === JOINT.slide);
      const [lo, hi] = turns && m.jnt_limited[j] ? [m.jnt_range[2 * j], m.jnt_range[2 * j + 1]] : [v, v];
      return n ? lo + (hi - lo) * (((n + 1) * (j + 2) * 0.6180339887) % 1) : v;
    });
  }
}

/** The numbers of all that isn't a shape's, a name's or a tree's to find shapes by. */
const weighed = ['body_pos', 'body_quat', 'body_mass', 'body_inertia', 'body_ipos', 'body_iquat', 'body_subtreemass', 'jnt_pos', 'jnt_axis', 'jnt_range', 'dof_M0', 'dof_armature', 'qpos0',
  'geom_rgba', 'geom_group', 'geom_contype', 'geom_conaffinity', 'body_contype', 'body_conaffinity', 'site_pos', 'site_quat', 'actuator_gear', 'eq_data'] as const;

describe.skipIf(!pack)('a robot without the shapes that are only looked at', () => {
  beforeAll(fetchFromPack);
  workerHere();

  it.each([
    'armor-abb-irb4600', 'ur5e', 'franka_panda', 'google_robot', 'so101', 'armor-husky', 'armor-unitree-g1', 'psyonic_ability_hand_right', 'ur5e on armor-husky', 'armor-ur10e on armor-unitree-b2',
  ])('%s moves, touches and looks as it did', async (id) => {
    const { files, entry } = await filesOf(id), there = await compileRobots(files, entry, { compile: inWorker }), here = await compileRobots(files, entry, null);
    const [a, b] = [there, here].map((h) => arrays(h.model)), own = readGeoms(here), touched: string[] = [];
    for (const k of weighed) expect(Array.from(a[k]), k).toEqual(Array.from(b[k]));
    const seen = readGeoms(there);
    expect(seen.map((g) => ({ ...g, mesh: g.mesh >= 0 && there.name(OBJ.mesh, g.mesh) }))).toEqual(own.map((g) => ({ ...g, mesh: g.mesh >= 0 && here.name(OBJ.mesh, g.mesh) })));
    own.forEach((g, i) => g.mesh >= 0 && expect(readMesh(there, seen[i].mesh)).toEqual(readMesh(here, g.mesh)));
    for (const q of poses(here, 40)) {
      const [x, y] = [there, here].map((h) => {
        state(h.data).qpos.set(q);
        h.mj.mj_forward(h.model, h.data);
        const met: string[] = [], low = lowestOf(h.model, h.data);
        eachContact(h.data, (g1, g2, dist) => void met.push(`${g1} ${g2} ${dist}`));
        touched.push(...met);
        return { met, weighs: Array.from(state(h.data).qfrc_bias), at: Array.from(state(h.data).xpos), low: own.map((g) => low(g.id)) };
      });
      expect([x.met, x.weighs, x.at]).toEqual([y.met, y.weighs, y.at]);
      expect(Math.max(...x.low.map((v, i) => Math.abs(v - y.low[i])))).toBeLessThan(1e-7);
    }
    // An arm counts time in another way than its base, which is nobody's concern.
    expect(says).not.toHaveBeenCalled();
    // Nothing on a base with four wheels can touch anything else on it.
    expect(touched.length > 0).toBe(id !== 'armor-husky');
    expect(there.model.nbuffer).toBeLessThan(here.model.nbuffer * (id === 'google_robot' ? 0.9 : 0.4));
    there.dispose();
    here.dispose();
  });
});

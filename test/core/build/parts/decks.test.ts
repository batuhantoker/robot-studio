/** Where an arm stands on every base: the table by itself, and against the robots where the library is there. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { bodyFor } from '@/app/robots/body';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import type { RobotSession } from '@/app/robots/session';
import { solids } from '@/cad/common/lowest';
import { BASE_IDS, basePart } from '@/core/build/parts/table';
import type { Deck } from '@/core/build/parts/types';
import { applyTransform, compose, quatToMat } from '@/core/math/linear/transform';
import { type Vec3, maxAbsDiff } from '@/core/math/linear/vec';
import { OBJ, state } from '@/physics/runtime/arrays';
import { deckOf } from '../../../../scripts/decks/measure';
import { fetchFromPack, pack, robots } from '../../../support/pack';

/** The narrowest foot an arm of the library has, the PiPER's (m). */
const FOOT = 0.08;
/** A robot that measures further from the table than this has changed (m). */
const CHANGED = 0.003;
const FIELDS = ['pos', 'size', 'middle', 'height', 'span', 'stance', 'com'] as const;
const inTable = (id: string): Deck => basePart(id)!.deck;

it.each(BASE_IDS)('%s has a deck an arm fits on, inside its own outline and over what it stands on', (id) => {
  const { size: [long, wide], middle: [x0, y0] = [0, 0], span: [ahead, behind, left, right], height, stance, com, quat } = inTable(id);
  // From the usual spot to each edge there is room for half a foot, and more robot beyond it.
  [[x0 + long / 2, ahead], [long / 2 - x0, behind], [y0 + wide / 2, left], [wide / 2 - y0, right]].forEach(([edge, outline]) => {
    expect(edge).toBeGreaterThanOrEqual(FOOT / 2);
    expect(edge).toBeLessThanOrEqual(outline + 1e-3);
  });
  expect(Math.hypot(...quat)).toBeCloseTo(1, 5);

  expect(stance.length).toBeGreaterThanOrEqual(3);
  stance.forEach(([x, y], i) => {
    expect(x).toBeLessThanOrEqual(ahead);
    expect(x).toBeGreaterThanOrEqual(-behind);
    expect(y).toBeLessThanOrEqual(left);
    expect(y).toBeGreaterThanOrEqual(-right);
    // Round by the left, the balance point is on the left of every side.
    const [u, v] = stance[(i + 1) % stance.length];
    expect((u - x) * (com[1] - y) - (v - y) * (com[0] - x)).toBeGreaterThan(0);
  });
  expect(com[2]).toBeLessThan(0);
  expect(com[2]).toBeGreaterThan(-height);
});

describe.skipIf(!pack)('on the robot itself', () => {
  beforeAll(fetchFromPack);

  it.each(BASE_IDS)('%s has it level, at its height, facing ahead and with nothing in the way', async (id) => {
    const s = await sessionFromCatalog(robots.find((r) => r.id === id)!, undefined, null);
    const deck = inTable(id), { size: [long, wide], middle: [x0, y0] = [0, 0] } = deck, d = state(s.handle.data), b = s.handle.id(OBJ.body, deck.body), floor = s.assembly.floorZ;
    expect(outdated(deck, s), 'the robot has changed: npx vitest run --config scripts/decks/vitest.config.mjs').toEqual([]);
    expect(b).toBeGreaterThan(0);
    const body = { R: quatToMat(d.xquat.subarray(4 * b, 4 * b + 4)), p: Array.from(d.xpos.subarray(3 * b, 3 * b + 3)) as Vec3 };
    const at = compose(body, { R: quatToMat(deck.quat), p: deck.pos }), { R } = at;
    expect(maxAbsDiff([R[2], R[5], R[8]], [0, 0, 1])).toBeLessThan(1e-3);
    expect(maxAbsDiff([R[0], R[3], R[6]], bodyFor(s).forward)).toBeLessThan(1e-3);
    expect(at.p[2] - floor).toBeCloseTo(deck.height, 3);

    s.assembly.root.updateMatrixWorld(true);
    const meshes = solids(s.assembly.root).map(({ mesh }) => mesh);
    for (const m of meshes) for (const material of [m.material].flat()) material.side = THREE.DoubleSide;
    const top = (x: number, y: number) => {
      const [u, v] = applyTransform(at, [x, y, 0]);
      return new THREE.Raycaster(new THREE.Vector3(u, v, floor + 5), new THREE.Vector3(0, 0, -1)).intersectObjects(meshes, false)[0]?.point.z ?? -Infinity;
    };
    for (const f of [-0.48, -0.24, 0, 0.24, 0.48]) for (const g of [-0.48, 0, 0.48]) expect(top(x0 + f * long, y0 + g * wide) - at.p[2]).toBeLessThan(0.004);
    s.dispose();
  });
});

/** What a deck in the table says that this robot no longer measures. */
function outdated(deck: Deck, s: RobotSession): string[] {
  const now = deckOf(s)!, list = (d: Deck, key: typeof FIELDS[number]) => [d[key] ?? [0, 0]].flat(2);
  const moved = FIELDS.filter((key) => list(deck, key).length !== list(now, key).length || maxAbsDiff(list(deck, key), list(now, key)) > CHANGED);
  return [...moved, ...(deck.body === now.body ? [] : ['body']), ...(['rails', 'legs'] as const).filter((key) => deck[key] !== now[key])];
}

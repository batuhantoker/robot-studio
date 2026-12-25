/** The team checker against one ordinary model of the same robots: both must find the same contacts. */
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CatalogRobot } from '@/app/library/catalog';
import { moduleLabel } from '@/app/robots/contact';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import { bodyShapes } from '@/cad/assembly/drawn';
import type { RobotSpec } from '@/core/robot/schema/types';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ } from '@/physics/runtime/arrays';
import { presetSpec } from '../../../support/fixtures';
import { allJointsRobot, withEffector } from '../../../support/robots';
import { Ordinary, trials } from './ordinary';
import { type Robot, dress, meshesOf, robot } from './robots';

describe('two robots touch exactly when one ordinary model holding both says so', () => {
  const models: Record<string, () => RobotSpec> = {
    'a three-link arm': () => presetSpec('spatial_3link'), 'a six-link arm': () => presetSpec('spatial_6link'),
    'one with every kind of joint': allJointsRobot, 'one with a gripper': () => withEffector('parallel'),
  };
  it.each([
    ['a three-link arm', 'a six-link arm'],
    ['one with a gripper', 'one with a gripper'],
    ['one with every kind of joint', 'a three-link arm'],
  ])('%s and %s', async (...names) => {
    const robots = [await robot(models[names[0]]()), await robot(models[names[1]]())];
    const both = new Ordinary(await ModelHandle.fromXml(Ordinary.xml(robots)), robots);
    let touched = 0;
    for (const { got, anew, want } of trials(robots, both, 400, 4)) {
      expect([got.length, anew.length]).toEqual(want.length ? [1, 1] : [0, 0]);
      if (!want.length) continue;
      touched++;
      expect(got[0]).toMatchObject({ a: 0, b: 1 });
      // Where the pose before had them deep in each other, it may still name the parts from then, as long as those touch.
      expect(want).toContainEqual(expect.objectContaining(got[0].contact));
      expect(anew[0].contact).toEqual({ a: want[0].a, b: want[0].b });
      // Robots with that many contacts stand in each other, and MuJoCo measures the others to a micrometre.
      if (want.length > 100) expect(anew[0].dist).toBe(-Infinity);
      else expect(Math.abs(anew[0].dist + want[0].depth)).toBeLessThan(2e-6);
    }
    expect(touched).toBeGreaterThan(100);
    expect(touched).toBeLessThan(300);
    both.dispose();
    robots.forEach((r) => r.checker.dispose());
  });
});

// public/robots is fetched locally, never committed, so these only run where the pack is.
const ROOT = 'public/robots/';
const pack = existsSync(`${ROOT}index.json`);

describe.skipIf(!pack)('real robots', () => {
  const robots: CatalogRobot[] = pack ? JSON.parse(readFileSync(`${ROOT}index.json`, 'utf8')).robots : [];
  const entry = (id: string) => robots.find((r) => r.id === id)!;
  beforeAll(() => {
    globalThis.fetch = (async (u: string) => new Response(readFileSync(ROOT + String(u).replace(/^.*?robots\//, '')))) as typeof fetch;
  });

  it.each([
    ['armor-ur5e', 'armor-kinova-gen3'],
    ['kuka_iiwa14', 'armor-fanuc-lrmate-200id'],
  ])('%s and %s touch when one ordinary model of both says so', async (...ids) => {
    const sessions = [await sessionFromCatalog(entry(ids[0]), undefined, null), await sessionFromCatalog(entry(ids[1]), undefined, null)];
    const files = new Map(ids.flatMap((id) => entry(id).files.map((f): [string, Uint8Array] => [f, readFileSync(ROOT + f)])));
    const robots = sessions.map((s, i): Robot => {
      const { xml } = entry(ids[i]), shapes = bodyShapes(s.assembly.drawn!, moduleLabel(s.assembly)), text = readFileSync(ROOT + xml, 'utf8');
      files.set(xml, new TextEncoder().encode(dress(text, shapes, (link) => s.handle.id(OBJ.body, link)).replace('<asset>', `<asset>${meshesOf(shapes)}`)));
      expect(shapes.every((x) => x.body > 0)).toBe(true);
      return {
        checker: s.collision!, shapes, home: s.home, limits: s.joints.map((j) => j.limits), reach: 1,
        links: (prefix) => `<attach model="${prefix}" body="${s.handle.name(OBJ.body, 1)}" prefix="${prefix}"/>`,
        joints: s.joints.map((j) => j.name),
      };
    });
    files.set('both.xml', new TextEncoder().encode(Ordinary.xml(robots, ids.map((id, r) => `<model name="r${r}_" file="${entry(id).xml}"/>`).join(''))));
    const both = new Ordinary(await ModelHandle.fromFiles(files, 'both.xml'), robots);
    let touched = 0;
    for (const { got, anew, want } of trials(robots, both, 400, 5)) {
      expect([got.length, anew.length]).toEqual(want.length ? [1, 1] : [0, 0]);
      if (!want.length) continue;
      touched++;
      expect(want).toContainEqual(expect.objectContaining(got[0].contact));
    }
    expect(touched).toBeGreaterThan(100);
    expect(touched).toBeLessThan(300);
    both.dispose();
    sessions.forEach((s) => s.dispose());
  });
});

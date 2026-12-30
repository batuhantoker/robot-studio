/** A place of a line with its robots somewhere: what falls to each of them, and what it gets done, as it would be in the running stage. */
import { describe, expect, it } from 'vitest';
import type { AtLine } from '@/core/site/robots/line/at-line';
import { Scene } from '@/core/site/robots/spot/line/scene';
import { setUp } from '@/core/site/robots/spot/line/setup';
import type { Spot } from '@/core/site/types';
import { runs, staffed } from '../../../../../support/site/arms';
import { CUPS } from '../../../../../support/site/car/big';
import { crewOf } from '../../../../../support/site/car/crew';
import { both, line } from '../../../../../support/site/car/line';

const welders = (y: number) => line('roof', {}, both('x', [0, y], { stand: 0.6 }));

describe('what falls to a robot', () => {
  it('is shared with those who do the same, by who is nearer', () => {
    const site = welders(2.5), crew = crewOf(site), scene = new Scene(crew), [a, b] = crew.hands.map((h) => scene.share(site, h).map(({ i }) => i));
    expect([a.length, b.length, a.some((i) => b.includes(i))]).toEqual([40, 40, false]);
    const alone = { ...site, robots: site.robots!.slice(0, 1) }, lone = crewOf(alone);
    expect(new Scene(lone).share(alone, lone.hands[0])).toHaveLength(80);
  });

  it('is all of it where the other one does something else', () => {
    const site = line('roof', {}, [{ entry: 'x', at: [0, -2.5], set: { stand: 0.6 } }, { entry: 'x', at: [1.8, 2.2], set: { stand: 0.6 }, brings: { what: 'left', at: [-2.2, 1.8] } }]), crew = crewOf(site, { r2: CUPS }), scene = new Scene(crew);
    expect(crew.hands.map((h) => scene.share(site, h).length)).toEqual([80, 3]);
  });

  it('is what its conveyor brings, for one that puts things on', () => {
    const site = line('welded', {}, [{ entry: 'x', at: [1.8, 2.2], set: { stand: 0.6 }, brings: { what: 'left', at: [-2.2, 1.8] } }]), crew = crewOf(site, CUPS), scene = new Scene(crew), [hand] = crew.hands, there = scene.stood(site, hand);
    expect(there.share.map((d) => scene.what(there, d))).toEqual(['car/door-front-left', 'car/door-rear-left', 'car/bonnet']);
    expect([scene.does(hand, there.layout), new Scene(crewOf(site)).does(crewOf(site).hands[0], there.layout)]).toEqual(['fit', 'weld']);
  });
});

describe('what a robot gets done', () => {
  it('is what it says of itself in the running stage', () => {
    const site = welders(3), [main, r2] = site.robots!, plant = staffed([...site.items], ...[main, r2].map(({ at, set }) => ({ at, set: { on: 'station-1' }, arm: { big: true, up: Number(set!.stand) } })));
    runs(plant, 20);
    const said = ['main', 'r2'].map((key) => (plant.team.worker(key) as unknown as AtLine).gets), did = new Scene(crewOf(site)).gets(site);
    expect(said[0]!.some).toBeLessThan(40);
    expect(['main', 'r2'].map((key) => did.get(key))).toEqual(said);
  });

  it('is worked out once for a site, and only for those who are asked about', () => {
    const site = welders(2.5), scene = new Scene(crewOf(site)), [main] = scene.crew.hands, one = scene.gets(site, [main]).get('main');
    expect([one, scene.gets(site, [main]).has('r2')]).toEqual([{ all: 40, some: 40 }, false]);
    expect(scene.gets(site).get('main')).toBe(one);
    expect(scene.gets(site).get('r2')).toEqual({ all: 40, some: 40 });
  });

  it('is less from further away, and as before once it is back', () => {
    const site = welders(2.5), scene = new Scene(crewOf(site)), { at } = site.robots![0], far = setUp(site, 'main', { at: { ...at, y: 3.2 }, stand: 0.6, things: {} }), back = setUp(far, 'main', { at, stand: 0.6, things: {} });
    expect([site, far, back].map((s) => scene.gets(s).get('main')!.some)).toEqual([40, expect.any(Number), 40]);
    expect(scene.gets(far).get('main')!.some).toBeLessThan(35);
  });
});

describe('what others meet of the robots', () => {
  it('is all of them where they stand on that site, but for the one that looks', () => {
    const base = welders(2.5), site = { ...base, robots: [...base.robots!, { key: 'r3', at: { x: 9, y: 9, yaw: 0 }, set: { stand: 0.3 } }] }, scene = new Scene(crewOf(site)), [main] = scene.crew.hands;
    expect(scene.bodies(site, main).map((b) => b.id)).toEqual(['r3', 'r2']);
    const to = setUp(site, 'r2', { at: { x: 1, y: -3, yaw: 0 }, stand: 1, things: {} });
    scene.stood(to, main);
    expect(scene.bodies(to).find((b) => b.id === 'r2')).toMatchObject({ x: 1, y: -3 });
    expect(Math.max(...scene.bodies(to).find((b) => b.id === 'r2')!.solids!.map((s) => s.size[2]))).toBeGreaterThan(0.9);
  });

  it('is as high as their stands are there from the first moment on', () => {
    const site = welders(2.5), crew = crewOf(site), high: number[] = [], [main, r2] = crew.hands, body = (at: Spot) => { const b = r2.body(at); high.push(Math.max(...b.solids!.map((s) => s.size[2]))); return b; };
    new Scene({ ...crew, hands: [main, { ...r2, body }] }).stood(setUp(site, 'r2', { at: site.robots![1].at, stand: 1, things: {} }), main);
    expect([high.length > 0, high.every((v) => v > 0.9)]).toEqual([true, true]);
  });

  it('isn’t its own conveyor where that is to be looked for later', () => {
    const site = line('welded', {}, [{ entry: 'x', at: [1.8, 2.2], set: { stand: 0.6 }, brings: { what: 'left', at: [0, -1.4] } }]), crew = crewOf(site, CUPS), scene = new Scene(crew), [main] = crew.hands, isClear = (gone: string[]) => scene.stood(site, main, gone).planner.isClear([main.arm.ready], { gap: 0 });
    expect([isClear([]), isClear(['hangers-1'])]).toEqual([false, true]);
  });
});

import { describe, expect, it } from 'vitest';
import { type Ride, type Way, join, layOn, ride, settle, straight } from '@/core/site/belts/parts/ride';
import type { Good, GoodId } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import { boxOf } from '@/core/site/run/lay';
import { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import { item, site } from '../../../../support/site/made';

const WHAT = Object.keys(GOODS) as GoodId[];
/** A quarter turn to the left, with nothing before or after it. */
const bend = (radius: number): Way => ({
  length: (radius * Math.PI) / 2,
  radius,
  at: (s) => ({ x: radius * Math.sin(s / radius), y: radius * (1 - Math.cos(s / radius)), z: 0.85, yaw: s / radius }),
});
const rising = (tilt: number): Way => ({ length: 4, at: (s) => ({ x: s * Math.cos(tilt), y: 0, z: 0.5 + s * Math.sin(tilt), yaw: 0, tilt }) });
const deepest = (goods: readonly Good[]) => Math.max(0, ...goods.flatMap((a, i) => goods.slice(0, i).map((b) => overlap(boxOf(a, a.at), boxOf(b, b.at)))));

/** Goods come in one after the other, as soon as there is room, until the way is full. */
function filled(way: Way, what: (i: number) => GoodId, yaw = 0): Good[] {
  const plant = new Plant(site(item('belt-1'))), now = plant.turn('belt-1')!, rides: Ride[] = [], going = { port: 'out', hold: true };
  for (let i = 0; i < 4000; i++) {
    ride(now, rides, way, 0.005, going);
    expect(deepest(now.goods())).toBeLessThan(1e-6);
    const next = plant.make(what(plant.goods.size), 'belt-1', { ...way.at(0), yaw }), last = rides.at(-1), long = Math.max(...next.size);
    if (last && last.s < 2 * long) plant.drop(next);
    else join(rides, way, next, 0);
  }
  return now.goods();
}

describe('goods on a way', () => {
  it('never touch in a tight turn, straight or across, whatever comes behind what', () => {
    for (const radius of [0.5, 0.8]) for (const yaw of [0, Math.PI / 2, 0.5]) {
      for (const what of WHAT) expect(filled(bend(radius), () => what, yaw).length).toBeGreaterThan(0);
      filled(bend(radius), (i) => WHAT[i % WHAT.length], yaw);
    }
  });

  it('close up on a straight belt to a finger’s width', () => {
    const xs = filled(straight(4, 0.85), () => 'carton').map((g) => g.at.x).sort((a, b) => b - a);
    expect(xs[0]).toBeCloseTo(2 - 0.25, 9);
    xs.slice(1).forEach((x, i) => expect(xs[i] - x).toBeGreaterThanOrEqual(0.5 + 0.02 - 1e-9));
  });

  it('lean with a slope, also lying across it', () => {
    const tilt = 0.2, way = rising(tilt), plant = new Plant(site(item('belt-1'))), now = plant.turn('belt-1')!;
    for (const turn of [0, Math.PI / 2, -Math.PI / 2, 1]) {
      const g = plant.make('box', 'belt-1', { ...way.at(1), yaw: turn }), { tilt: t = 0, roll: r = 0 } = layOn(now, [], way, 0.6, g, g.at)!;
      // How far its front and its left side rise per metre, which is what the slope does in those directions.
      expect(Math.sin(t)).toBeCloseTo(Math.sin(tilt) * Math.cos(turn), 9);
      expect(Math.cos(t) * Math.sin(r)).toBeCloseTo(-Math.sin(tilt) * Math.sin(turn), 9);
      plant.drop(g);
    }
  });
});

describe('a good lifted off a way', () => {
  const stage = (hold: boolean) => {
    const plant = new Plant(site(item('infeed-1', -1.45, 0, 0, { every: 1 }), item('belt-1', 0, 0, 0, { hold })));
    for (let i = 0; i < 900; i++) plant.advance(1 / 60);
    const [first, next] = plant.on('belt-1').sort((a, b) => b.at.x - a.at.x), from = { ...plant.poseOf(first) };
    expect(plant.take(first, null, 'robot')).toBe(true);
    const lift = (z: number, y = 0) => { first.at = { ...from, y, z: from.z + z }; for (let i = 0; i < 60; i++) plant.advance(1 / 60); return next.at.x; };
    return { plant, first, next, lift, was: next.at.x };
  };

  it('is not run into by the next one, which comes on once there is room', () => {
    for (const [up, aside] of [[0.31, 0], [0, 0.42]]) {
      const s = stage(true);
      expect([s.lift(0), s.lift(0.1), s.lift(0.29)]).toEqual([s.was, s.was, s.was]);
      expect(s.plant.places(s.first, 'belt-1').length).toBeGreaterThan(0);
      expect(s.lift(0.2)).toBe(s.was);
      expect(s.lift(up, aside)).toBeGreaterThan(s.was + 0.2);
    }
  });

  it('can be put back where it was, and rides on', () => {
    const { plant, first, lift, was } = stage(true);
    lift(0.2);
    expect(plant.put(first, 'belt-1', { ...plant.poseOf(first), z: 0.85 })).toBe(true);
    for (let i = 0; i < 60; i++) plant.advance(1 / 60);
    expect((plant.memory('belt-1') as { rides: Ride[] }).rides.map((r) => r.good)[0]).toBe(first.id);
    expect(plant.on('belt-1').find((g) => g.at.x > was + 0.1)).toBe(first);
  });

  it('stops the belt only once the one behind it has come up to it', () => {
    const plant = new Plant(site(item('belt-1', 0, 0, 0, { length: 4 }))), [a, b, c] = [1, 0, -0.6].map((x) => { const g = plant.make('carton', 'belt-1', { x: 9, y: 0, z: 0, yaw: 0 }); plant.move(g, null, 'r'); expect(plant.put(g, 'belt-1', { x, y: 0, z: 0.85, yaw: 0 })).toBe(true); return g; });
    plant.take(b, null, 'robot');
    plant.advance(0.2);
    expect([a.at.x, c.at.x]).toEqual([expect.closeTo(1.06, 9), expect.closeTo(-0.54, 9)]);
    plant.advance(0.2);
    expect(c.at.x).toBeLessThanOrEqual(-0.52 + 1e-9);
  });
});

describe('a good set down on a way', () => {
  const at = (x: number, y = 0) => ({ x, y, z: 0.85, yaw: 0 });
  const stage = () => {
    const plant = new Plant(site(item('belt-1'), item('belt-2', 2))), hand = () => { const g = plant.make('carton', 'belt-1', at(0)); plant.move(g, null, 'r'); return g; };
    return { plant, hand };
  };

  it('is only asked about until it is let go', () => {
    const { plant, hand } = stage(), g = hand(), was = JSON.stringify([plant.memory('belt-2'), g]);
    expect(plant.places(g, 'belt-2').length).toBeGreaterThan(5);
    expect(JSON.stringify([plant.memory('belt-2'), g])).toBe(was);
  });

  it('does not lie in one that hangs over the joint, before it or behind it', () => {
    const { plant, hand } = stage(), a = hand();
    expect(plant.put(a, 'belt-1', at(0.7))).toBe(true);
    while (plant.poseOf(a).x < 0.95) plant.advance(1 / 60);
    const { x } = plant.poseOf(a), b = hand();
    expect(a.on).toBe('belt-1');
    expect(plant.put(b, 'belt-2', at(x + 0.45))).toBe(false);
    expect(plant.put(b, 'belt-2', at(x + 0.53))).toBe(true);
    while (a.on === 'belt-1') plant.advance(1 / 60);
    const c = hand(), back = plant.poseOf(a).x - 0.45;
    expect(plant.put(c, 'belt-1', at(back))).toBe(false);
  });

  it('is taken in among the others where it lies, and none of them moves for it', () => {
    const { plant } = stage(), now = plant.turn('belt-1')!, way = straight(2, 0.85), rides: Ride[] = [];
    const [a, b, c] = [-0.6, 0.6, 0].map((x) => plant.make('carton', 'belt-1', at(x)));
    for (const g of [a, b, c]) {
      expect(layOn(now, rides, way, 0.6, g, g.at)).toEqual(expect.objectContaining({ x: expect.closeTo(g.at.x, 9), z: 0.85 }));
      settle(rides, way, g);
    }
    expect(rides.map((r) => r.good)).toEqual([b.id, c.id, a.id]);
    expect(layOn(now, rides, way, 0.6, plant.make('blank', 'belt-1', at(0.1)), at(0.1))).toBeNull();
    expect(layOn(now, rides.slice(0, 0), way, 0.6, a, at(0, 0.4))).toBeNull();
  });
});

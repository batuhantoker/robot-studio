/** The robots that work on a stage. */
import { describe, expect, it } from 'vitest';
import type { Plant } from '@/core/site/run/plant';
import { armAt, away, feed, runs, staffed } from '../../../support/site/arms';

const AT = { x: 0, y: 0, yaw: 0 }, busy = (): Plant => {
  const plant = staffed([...feed(), ...away(2, 0.35, 0)], { at: AT, set: { from: 'belt-1', to: 'belt-2' } });
  while (!plant.team.worker('main')!.held) runs(plant, 0.1);
  return plant;
};

describe('a robot', () => {
  it('has the job its place gives it, and none without', () => {
    const { team } = staffed([...feed()], { at: AT, set: { from: 'belt-1' } }, { at: AT, set: { stand: 0.4 } });
    expect(team.jobOf('main')).toEqual({ from: 'belt-1', at: '', on: '', to: '', speed: 100, stand: 0 });
    expect([team.jobOf('r2'), team.jobOf('r3'), team.worker('r2'), team.says('r2')]).toEqual([null, null, undefined, null]);
  });

  it('holds what it has taken, which nobody else can take', () => {
    const plant = busy(), { good } = plant.team.worker('main')!.held!;
    expect(plant.team.holds(good)).toBe(true);
    expect(plant.free(good)).toBe(false);
    expect(plant.take(good, null, 'r2')).toBe(false);
    expect(plant.team.holds([...plant.goods.values()].find((g) => g !== good)!)).toBe(false);
  });

  it('lets go of it when it is taken off its work: back where it can lie, or off the stage', () => {
    const plant = busy(), { good } = plant.team.worker('main')!.held!;
    plant.team.dismiss('main');
    expect(plant.team.worker('main')).toBeUndefined();
    expect(!plant.goods.has(good.id) || ['belt-1', 'belt-2'].includes(good.on!)).toBe(true);
    expect(good.by).toBeNull();
  });

  it('says why it can’t do its job at all, until it comes with what it takes', () => {
    const plant = staffed([...feed(), ...away(2, 0.35, 0)], { at: AT, set: { from: 'belt-1', to: 'belt-2' } });
    plant.team.dismiss('main', 'Has no tool to work with');
    expect(plant.says('main')).toEqual({ state: 'blocked', text: 'Has no tool to work with' });
    plant.team.seat('main', armAt(AT, { up: 0.5 }));
    expect(plant.says('main')!.state).toBe('waits');
  });

  it('keeps what it holds when it is put down elsewhere, and goes on from there', () => {
    const plant = busy(), worker = plant.team.worker('main')!, { good } = worker.held!;
    worker.lifted();
    runs(plant, 1);
    expect(worker.held!.good).toBe(good);
    plant.team.seat('main', armAt({ x: 0.05, y: -0.05, yaw: 0.1 }, { up: 0.5 }));
    for (let i = 0; good.by && i < 100; i++) runs(plant, 0.1);
    expect(good.on).toBe('belt-2');
  });
});

describe('all of them', () => {
  it('stop when their job is taken from them', () => {
    const plant = busy(), { site } = plant.layout;
    plant.refit({ ...site, robots: [{ key: 'main', at: AT }] });
    expect([plant.team.worker('main'), plant.says('main')]).toEqual([undefined, null]);
  });

  it('begin again with the stage, with nothing in their hands', () => {
    const plant = busy();
    plant.restart();
    expect(plant.team.worker('main')!.held).toBeNull();
    expect([...plant.goods.values()].every((g) => !g.by)).toBe(true);
    runs(plant, 20);
    expect(plant.tally.of('main').parts).toBeGreaterThan(0);
  });
});

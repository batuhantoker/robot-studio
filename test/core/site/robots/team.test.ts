/** The robots that work on a stage. */
import { describe, expect, it, vi } from 'vitest';
import { AtLine } from '@/core/site/robots/line/at-line';
import type { Plant } from '@/core/site/run/plant';
import { armAt, away, feed, runs, staffed } from '../../../support/site/arms';
import { PAINT, PART, SAND, bench, by, robot, until } from '../../../support/site/holder';
import { chain, item } from '../../../support/site/made';

const AT = { x: 0, y: 0, yaw: 0 }, busy = (): Plant => {
  const plant = staffed([...feed(), ...away(2, 0.35, 0)], { at: AT, set: { from: 'belt-1', to: 'belt-2' } });
  while (!plant.team.worker('main')!.held) runs(plant, 0.1);
  return plant;
};

describe('a robot', () => {
  it('has the job its place gives it, and none without', () => {
    const { team } = staffed([...feed()], { at: AT, set: { from: 'belt-1' } }, { at: AT, set: { stand: 0.4 } });
    expect(team.jobOf('main')).toEqual({ tool: '', from: 'belt-1', at: '', on: '', to: '', speed: 100, stand: 0 });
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

  it('begins anew where it is put all at once, whatever it works on', () => {
    const line = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'roof' }], ['station-1', {}], ['lineend-1', {}]), { x } = line.find((i) => i.id === 'station-1')!.at;
    for (const plant of [bench(by(SAND)), staffed(line, { at: { x, y: 2.5, yaw: -Math.PI / 2 }, set: { on: 'station-1' }, arm: { big: true, up: 0.6 } })]) {
      const { team } = plant, one = team.worker('main')!, isFolded = () => one.q.slice(1).every((v, k) => Math.abs(v - one.arm.ready[k + 1]) < 1e-9);
      for (let i = 0; i < 600 && team.says('main')!.state !== 'works'; i++) runs(plant, 0.1);
      runs(plant, 2);
      expect(isFolded()).toBe(false);
      team.seat('main', one.arm, undefined, true);
      expect(one.q).toEqual(one.arm.ready);
      team.appear();
      expect(isFolded()).toBe(true);
    }
  });
});

describe('all of them', () => {
  it('stop when their job is taken from them', () => {
    const plant = busy(), { site } = plant.layout;
    plant.refit({ ...site, robots: [{ key: 'main', at: AT }] });
    expect([plant.team.worker('main'), plant.says('main')]).toEqual([undefined, null]);
  });

  it('go on without one that won’t come: somebody stands in for it', () => {
    const LOW = { width: 0.3, height: 0.65 }, second = chain({ x: 4.4, y: 0.5, yaw: 0 }, ['infeed-3', { ...LOW, what: 'blank', every: 5 }], ['belt-3', { ...LOW, length: 1.2 }]);
    const did = (goes: (plant: Plant) => void) => {
      const plant = staffed([...feed(), ...away(2, 0.35, 0), ...second, ...away(4, 6.35, 0)], { at: AT, set: { from: 'belt-1', to: 'belt-2' } }, { at: { ...AT, x: 6 }, set: { from: 'belt-3', to: 'belt-4' } });
      plant.team.dismiss('r2');
      goes(plant);
      runs(plant, 30);
      expect(plant.team.worker('r2')).toBeUndefined();
      return ['main', 'r2'].map((key) => plant.tally.of(key).parts > 1);
    };
    expect([did(() => {}), did(({ team }) => team.goesWithout(['r2']))]).toEqual([[true, false], [true, true]]);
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

it('think one after the other, for the first of them to begin soon, and not as much once all of them can', () => {
  const LINE = chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { what: 'roof' }], ['station-1', {}], ['lineend-1', {}]), { x } = LINE.find(({ id }) => id === 'station-1')!.at, on = { on: 'station-1' };
  const plant = staffed([...LINE, item('hangers-1', x - 0.4, 4, -Math.PI / 2, { brings: 'left' })], ...[1, -1].map((side) => ({ at: { x, y: 2.5 * side, yaw: (-side * Math.PI) / 2 }, set: on, arm: { big: true, up: 0.6 } })), { at: { x: x + 1.8, y: 2.2, yaw: -Math.PI / 2 }, set: { ...on, from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });
  const { thinksOn } = AtLine.prototype, log: { key: string; can: boolean }[][] = [], thinks = vi.spyOn(AtLine.prototype, 'thinksOn').mockImplementation(function (this: AtLine) { thinksOn.call(this); log.at(-1)!.push({ key: this.key, can: ['main', 'r2', 'r3'].every((key) => (plant.team.worker(key) as AtLine).canBegin) }); });
  try {
    for (let i = 0; i < 600; i++) { log.push([]); plant.advance(1 / 60); }
  } finally {
    thinks.mockRestore();
  }
  const all = log.flat(), first = (key: string) => all.findIndex((t) => t.key === key), last = (key: string) => all.map((t) => t.key).lastIndexOf(key), begun = log.findIndex((some) => some.at(-1)?.can);
  expect([first('main'), last('main') < first('r2'), last('r2') < first('r3')]).toEqual([0, true, true]);
  expect([log.slice(0, begun), log.slice(begun + 1)].map((some) => Math.max(...some.map((l) => l.length)))).toEqual([6, 3]);
});

it('knows how much of a part gets done from where robots stand, by one alone and by all together', () => {
  const wide = item('holder-1', 0, 0, 0, { ...PART, length: 1.6 }), known = (plant: Plant) => (until(plant, () => plant.team.gets('holder-1').length > 0, 10), plant.team.gets('holder-1'));
  const [left, right, both] = [[0.4], [-0.4], [0.4, -0.4]].map((sides) => known(staffed([wide], ...sides.map((y) => by(SAND, y))))).map(([only]) => only.share);
  expect([left, right].every((share) => share > 0.3 && share < 0.8)).toBe(true);
  expect(both).toBeGreaterThan(Math.max(left, right) + 0.1);
  expect(both).toBeLessThanOrEqual(left + right);
  const each = known(staffed([wide], by(PAINT, 0.4), by(SAND, -0.4)));
  expect(each.map(({ does }) => does)).toEqual(['sand', 'paint']);
  expect(each[0].share).toBeCloseTo(right, 9);
});

it('doesn’t say how much that is until it is known of everyone who works there', () => {
  const plant = bench(by(SAND), by(PAINT, 0.5));
  expect([plant.team.gets('holder-1'), plant.team.gets('gone')]).toEqual([[], []]);
  until(plant, () => !!robot(plant).coat, 10);
  plant.team.dismiss('r2', 'Has no tool to work with');
  expect(plant.team.gets('holder-1')).toEqual([]);
});

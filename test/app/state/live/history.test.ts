/** The last seconds of joints, torque and error, as the live charts show them. */
import { describe, expect, it } from 'vitest';
import type { Snapshot } from '@/app/state/live/bus';
import { HISTORY_SECONDS, LiveHistory, rates } from '@/app/state/live/history';

const snap = (session: object, q = [0.1, 0.2], sim: { applied: number[] } | null = null, torque = sim?.applied ?? [1, 2]) => ({
  session, q, bias: [1, 2], torque, sim, posed: { limbs: [{ tip: { p: [1, 2, 3] } }] }, limbs: [{ svd: { manipulability: 0.5 } }],
}) as unknown as Snapshot;

function recorder() {
  const clock = { now: 0 };
  return { clock, history: new LiveHistory(() => clock.now) };
}

describe('live history', () => {
  it('records in every mode, taking torque from the sim when there is one', () => {
    const { clock, history } = recorder();
    const robot = {};
    history.record(snap(robot));
    clock.now = 0.05;
    history.record(snap(robot, [0.3, 0.4], { applied: [7, 8], error: [0.01, 0.02] } as { applied: number[] }));
    expect(history.samples.map((s) => s.tau)).toEqual([[1, 2], [7, 8]]);
    expect(history.samples.map((s) => s.error)).toEqual([null, [0.01, 0.02]]);
    expect(history.samples[1].t).toBeCloseTo(0.05);
  });

  it('records no torque on a free swing, whatever would hold the pose', () => {
    const { history } = recorder();
    history.record(snap({}, [0.1, 0.2], null, [0, 0]));
    expect(history.samples[0].tau).toEqual([0, 0]);
  });

  it('copies the joint vector, which the caller reuses', () => {
    const { history } = recorder();
    const q = [1, 2];
    history.record(snap({}, q));
    q[0] = 9;
    expect(history.samples[0].q).toEqual([1, 2]);
  });

  it('starts over for a new robot, whose joints differ', () => {
    const { clock, history } = recorder();
    history.record(snap({}));
    clock.now = 1;
    history.record(snap({}));
    expect(history.samples).toHaveLength(1);
  });

  it('skips the gap of a hidden tab', () => {
    const { clock, history } = recorder();
    const robot = {};
    history.record(snap(robot));
    clock.now = 500;
    history.record(snap(robot));
    expect(history.samples[1].t - history.samples[0].t).toBeLessThanOrEqual(0.25);
  });

  it('keeps only the window', () => {
    const { clock, history } = recorder();
    const robot = {};
    for (let i = 0; i < 3000; i++) {
      clock.now = i * 0.05;
      history.record(snap(robot));
    }
    const { samples } = history;
    expect(samples.at(-1)!.t - samples[0].t).toBeLessThanOrEqual(HISTORY_SECONDS);
    expect(samples.length).toBeLessThanOrEqual(HISTORY_SECONDS * 20 + 1);
  });

  it('differentiates with the real spacing and has no first rate', () => {
    const r = rates([0, 0.05, 0.15], [0, 1, 3]);
    expect(r[0]).toBeNaN();
    expect(r.slice(1)).toEqual([20, 20]);
  });
});

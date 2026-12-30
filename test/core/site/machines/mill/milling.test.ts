import { describe, expect, it } from 'vitest';
import { GOODS } from '@/core/site/loose/ready';
import { LIFT, PART, TOOLS, milling, swap } from '@/core/site/machines/mill/milling';

const ROOM = { load: 0.178, home: 0.404 }, lines = milling(ROOM), [L, W, H] = GOODS.blank.size;

describe('the way the mill makes its part', () => {
  it('starts and ends with the part at the door, the first tool in and the head up', () => {
    const last = lines.at(-1)!;
    expect(last.to).toEqual([-ROOM.load, 0, ROOM.home]);
    expect([lines[0].tool, last.tool]).toEqual([0, 0]);
  });

  it('changes tools only where the wheel can come to the spindle', () => {
    const changes = lines.filter((l) => l.how === 'change');
    expect(changes.map((l) => l.tool)).toEqual([1, 2, 0]);
    lines.forEach((l, i) => {
      if (l.how !== 'change') return;
      expect([l.to[2], lines[i - 1].to[2]]).toEqual([ROOM.home - LIFT, ROOM.home - LIFT]);
    });
    // The wheel is all the way in before the head lifts, and turns only while the head is up.
    for (let t = 0; t <= 1; t += 0.01) {
      const { near, up, turn } = swap(t);
      if (up > 0) expect(near).toBe(1);
      if (turn > 0 && turn < 1) expect(up).toBe(1);
    }
    expect([swap(0), swap(1)]).toEqual([{ near: 0, up: 0, turn: 0 }, { near: 0, up: 0, turn: 1 }]);
  });

  it('moves across only over the raw block or beside it', () => {
    lines.forEach(({ how, to, tool }, i) => {
      if (how !== 'over' || !i) return;
      const from = lines[i - 1].to, { r, long } = TOOLS[tool];
      if (from[0] === to[0] && from[1] === to[1]) return;
      const beside = (Math.min(Math.abs(from[1]), Math.abs(to[1])) - r > L / 2 && Math.sign(from[1]) === Math.sign(to[1])) || Math.min(from[0], to[0]) - r > W / 2;
      expect([i, beside || to[2] - long > H]).toEqual([i, true]);
    });
  });

  it('makes a part that a block is large enough for', () => {
    const { outline: o, pocket: p, hole, bore, ledge, top } = PART;
    expect([o.l < L / 2, o.w < W / 2, top < H, ledge < p.floor, p.floor < top]).toEqual([true, true, true, true, true]);
    // The holes lie in the wall between outline and pocket, the bore in the pocket's floor.
    expect(Math.hypot(Math.max(0, hole.l - p.l), Math.max(0, hole.w - p.w)) - hole.r).toBeGreaterThan(0.002);
    expect([o.l - hole.l - hole.r > 0.003, o.w - hole.w - hole.r > 0.003, bore < p.w]).toEqual([true, true, true]);
    // No corner is rounder than its cutter can go.
    expect(Math.min(p.r, bore)).toBeGreaterThanOrEqual(TOOLS[1].r);
  });
});

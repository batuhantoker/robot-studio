import { describe, expect, it } from 'vitest';
import { newGood } from '@/core/site/goods';
import type { Made, Solid } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { IDLE, type Tended } from '@/core/site/machines/cnc/tended';
import { CONVEYOR, type LatheSet, axesOf, lathe, programOf } from '@/core/site/machines/lathe';
import { LATHE, TURRET } from '@/core/site/machines/lathe/size';
import { TOOLS } from '@/core/site/machines/lathe/turning';
import { overlap } from '@/core/site/solids';
import type { Settings } from '@/core/site/types';

const machine = (set: Settings = {}) => made(lathe, { set }) as Made<LatheSet>;
const it_ = machine(), { lines, seconds } = programOf(it_), bar = newGood('bar');
const works = (line: number): Tended => ({ ...IDLE, at: 'works', has: 'begun', door: 0, grip: 1, line });
const parts = (solids: Solid[], hit: Solid) => solids.filter((s) => overlap(s, hit) > 1e-6).map((s) => s.part);

describe('the lathe', () => {
  it('offers its chuck right behind the open door, over the sill', () => {
    const [at] = lathe.nests!(it_, bar), end = at.y + bar.size[2];
    expect([LATHE.front - at.x < 0.35, at.z > LATHE.sill, at.roll]).toEqual([true, true, -Math.PI / 2]);
    // The free end is what a hand or a gripper has hold of: 0.2 m wide and high it goes in from the front, past the jaws, and out along the spindle.
    const way: Solid = { part: 'hand', shape: 'box', at: { x: (LATHE.front + at.x) / 2, y: LATHE.jaws.end + 0.105, z: at.z - 0.1, yaw: 0 }, size: [LATHE.front - at.x, 0.2, 0.2] };
    expect(way.at.y + 0.1).toBeGreaterThan(end);
    expect(parts(lathe.solids(it_, IDLE), way)).toEqual([]);
    expect(parts(lathe.solids(it_, { ...IDLE, door: 0 }), way)).toEqual(['door']);
  });

  it('takes nothing but round bars', () => {
    expect(lathe.takes).toEqual(['bar']);
    for (const what of ['blank', 'carton', 'box', 'tote'] as const) expect(lathe.nests!(it_, newGood(what))).toEqual([]);
  });

  it('moves neither slide further than it can go, nor faster', () => {
    for (const cycle of [30, 45, 600]) {
      const it = machine({ cycle }), p = programOf(it);
      let last = axesOf(it, works(0));
      expect([last.off, last.y]).toEqual([TURRET.rest.off, TURRET.rest.y]);
      for (let i = 0; i < p.lines.length; i++) for (let k = 1; k <= 10; k++) {
        const now = axesOf(it, works(i + k / 10)), speed = Math.hypot(now.off - last.off, now.y - last.y) / (p.seconds[i] / 10);
        // Across it goes 0.2 m, along 0.4 m, and no slide is faster than 0.508 m/s.
        expect([TURRET.rest.off - now.off <= 0.201, TURRET.rest.y - now.y <= 0.406, now.off <= TURRET.rest.off + 1e-9, now.y <= TURRET.rest.y + 1e-9]).toEqual([true, true, true, true]);
        if (cycle >= 45) expect(speed).toBeLessThan(0.508 * Math.SQRT2);
        last = now;
      }
    }
  });

  it('keeps the turret clear of chuck, bar, walls and door', () => {
    const disc = TURRET.r / Math.cos(Math.PI / TURRET.stations), out = Math.max(...TOOLS.map((t) => t.out)), wrong = new Set<string>();
    for (let line = 0; line <= lines.length; line += 0.05) {
      const m = works(line), { off, y } = axesOf(it_, m), solids = lathe.solids(it_, m), [turret] = solids.filter((s) => s.part === 'turret');
      for (const part of parts(solids.filter((s) => s !== turret), turret)) wrong.add(part);
      // The face stays ahead of the jaws wherever the disc reaches over them, and beside the bar.
      if (off < disc + LATHE.chuck.r && y < LATHE.jaws.end + 0.003) wrong.add(`disc in the jaws on line ${line.toFixed(1)}`);
      if (off < disc && y < LATHE.chuck.face + bar.size[2]) wrong.add(`disc in the bar on line ${line.toFixed(1)}`);
      expect(off).toBeGreaterThan(out - 0.021);
    }
    // As a box round the disc it reaches over the chuck and the bed, and its back end into the housing, which is hollow.
    expect([...wrong].filter((w) => !['chuck', 'jaw', 'bed', 'housing'].includes(w))).toEqual([]);
  });

  it('spins the bar whenever a tool cuts, always the same way, and stops it as it was', () => {
    let last = 0, fastest = 0;
    for (let i = 0; i < lines.length; i++) for (let k = 1; k <= 20; k++) {
      const { spun } = axesOf(it_, works(i + k / 20)), speed = (spun - last) / (seconds[i] / 20);
      expect(speed).toBeGreaterThanOrEqual(0);
      if (lines[i].how === 'cut') expect(speed).toBeGreaterThan(0.5);
      [last, fastest] = [spun, Math.max(fastest, speed)];
    }
    expect(fastest).toBeLessThan(6);
    expect(Math.abs(3 * last - Math.round(3 * last))).toBeLessThan(1e-9);
  });

  it('brings the chuck to rest with one jaw up when it is stopped, and up to speed again', () => {
    for (const line of [0.4, 4.5, 29.5, 41, lines.length - 0.5]) {
      const at = (state: Tended['at'], back: number) => axesOf(it_, { ...works(line), at: state, back }).spun;
      for (const state of ['stops', 'works'] as const) {
        const spun = Array.from({ length: 41 }, (_, i) => at(state, state === 'stops' ? i / 40 : 1 - i / 40));
        spun.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(spun[i] - 1e-9));
        const rests = 3 * (state === 'stops' ? spun[40] : spun[0]);
        expect(Math.abs(rests - Math.round(rests))).toBeLessThan(1e-9);
      }
      // Both ways it goes on from where the program has it, give or take a whole number of jaws.
      expect(at('stops', 1e-9)).toBeCloseTo(at('works', 0), 6);
      expect(at('works', 1e-9)).toBeCloseTo(at('works', 0), 6);
    }
  });

  it('draws a tool out the way it came when it is stopped', () => {
    const drilling = works(lines.findIndex((l) => l.tool === 1 && l.how === 'cut') + 0.9), start = axesOf(it_, drilling);
    for (let back = 0; back <= 1; back += 0.01) {
      const { off, y } = axesOf(it_, { ...drilling, at: 'stops', back });
      if (y - TOOLS[1].ahead < LATHE.chuck.face + bar.size[2]) expect(off).toBeCloseTo(start.off, 9);
    }
    const turningOff = works(lines.findIndex((l) => l.how === 'cut') + 3.5), was = axesOf(it_, turningOff);
    for (let back = 0; back <= 1; back += 0.01) {
      const { off, y } = axesOf(it_, { ...turningOff, at: 'stops', back });
      if (y > was.y + 1e-6) expect(off).toBeGreaterThan(TOOLS[0].out + bar.size[0] / 2);
    }
  });

  it('has its conveyor stand at the right, out of the way of whoever loads it', () => {
    const without = lathe.solids(it_), withIt = lathe.solids(machine({ conveyor: true })), [more] = withIt.slice(without.length), [at] = lathe.stands!(it_);
    expect([withIt.length, withIt.slice(0, -1), more.part]).toEqual([without.length + 1, without, 'conveyor']);
    expect([more.at.y - more.size[1] / 2, more.at.y + more.size[1] / 2]).toEqual([LATHE.base[1], CONVEYOR.to].map((v) => expect.closeTo(v, 9)));
    expect(more.at.y - more.size[1] / 2 - at.y).toBeGreaterThan(0.9);
    expect(at.x - LATHE.front).toBeGreaterThan(0.25);
  });
});

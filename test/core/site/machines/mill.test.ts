import { describe, expect, it } from 'vitest';
import { newGood } from '@/core/site/goods';
import { made } from '@/core/site/kinds';
import { DOOR, WALL, cutOf } from '@/core/site/machines/cnc/front';
import { TOOLS } from '@/core/site/machines/mill/milling';
import { IDLE, type Tended } from '@/core/site/machines/cnc/tended';
import { type MillSet, axesOf, mill, programOf, sizeOf } from '@/core/site/machines/mill';
import { boxOf } from '@/core/site/run/lay';
import { overlap, topOf } from '@/core/site/solids';
import type { Made, Solid } from '@/core/site/kind';

const SIZES = ['small', 'large'], machine = (size: string, cycle = 45) => made(mill, { set: { size, cycle } }) as Made<MillSet>;
const works = (line: number): Tended => ({ ...IDLE, at: 'works', has: 'begun', door: 0, line });
const of = (solids: Solid[], part: string) => solids.filter((s) => s.part === part);

describe.each(SIZES)('the %s mill', (size) => {
  const it_ = machine(size), s = sizeOf(it_), { lines } = programOf(it_), part = newGood('blank');

  it('offers its vice right behind the open door, over the sill', () => {
    const [at] = mill.nests!(it_, part), solids = mill.solids(it_, IDLE), along = part.size[0] / 2;
    expect(s.front - at.x).toBeLessThan(size === 'small' ? 0.45 : 0.55);
    expect(at.z).toBeGreaterThan(s.sill);
    expect([at.y - along > s.axis - s.opening / 2, at.y + along < s.axis + s.opening / 2]).toEqual([true, true]);
    // A hand 0.2 m wide and high goes in straight from the front, and nothing is in its way.
    const way: Solid = { part: 'hand', shape: 'box', at: { x: (s.front + at.x) / 2, y: at.y, z: at.z + 0.03, yaw: 0 }, size: [s.front - at.x, 0.2, 0.2] };
    expect(solids.filter((d) => d.part !== 'vice' && overlap(d, way) > 1e-6).map((d) => d.part)).toEqual([]);
    // Through the shut one there is no way.
    expect(mill.solids(it_, { ...IDLE, door: 0 }).filter((d) => overlap(d, way) > 1e-6).map((d) => d.part)).toContain('door');
  });

  it('holds the part between its jaws, clear of the table', () => {
    const solids = mill.solids(it_, IDLE);
    for (const at of mill.nests!(it_, part)) {
      const lies = boxOf(part, at);
      expect(solids.filter((d) => overlap(d, lies) > 1e-6)).toEqual([]);
      const [near, far] = of(solids, 'vice').map((d) => Math.abs(d.at.x - at.x) - d.size[0] / 2 - part.size[1] / 2);
      expect([near < 0.005, far < 0.005]).toEqual([true, true]);
      expect(topOf(of(solids, 'vice')[0]) - at.z).toBeCloseTo(0.022, 3);
    }
  });

  it('keeps table, head and doors inside its walls, and clear of each other, all the way through', () => {
    const wrong = new Set<string>();
    for (let line = 0; line <= lines.length; line += 0.1) {
      const solids = mill.solids(it_, works(line)), { x, y } = axesOf(it_, works(line)), { w, l } = s.table;
      for (const a of [...of(solids, 'head'), ...of(solids, 'vice')]) for (const b of solids) if (a !== b && overlap(a, b) > 1e-6) wrong.add(`${a.part} in ${b.part}`);
      // Its end may be in the pocket, which is solid only for others.
      if (x - w / 2 < s.back + WALL || x + w / 2 > s.front - DOOR.behind - DOOR.thick || Math.abs(y) + l / 2 > s.width / 2 - WALL) wrong.add('table in a wall');
    }
    expect([...wrong]).toEqual([]);
  });

  it('brings the tip of every tool down to the part, never into vice or table', () => {
    let lowest = Infinity;
    for (let line = 0; line <= lines.length; line += 0.05) {
      const { nose, tool } = axesOf(it_, works(line));
      if (tool >= 0) lowest = Math.min(lowest, nose - TOOLS[tool].long - s.table.z);
    }
    // On the ledge, a little over the jaws.
    expect(lowest).toBeGreaterThan(0.107);
    expect(lowest).toBeLessThan(0.13);
  });

  it('moves no axis further than it can go, nor faster', () => {
    const { travel, table, spindle, axis } = s;
    for (const cycle of [30, 45, 600]) {
      const it = machine(size, cycle), p = programOf(it);
      let last = axesOf(it, works(0)), line = 0;
      expect(last.x).toBeCloseTo(spindle + travel.x / 2, 9);
      for (let i = 0; i < p.lines.length; i++) for (let k = 1; k <= 10; k++) {
        line = i + k / 10;
        const now = axesOf(it, works(line)), dt = p.seconds[i] / 10;
        expect(Math.abs(now.x - spindle)).toBeLessThanOrEqual(travel.x / 2 + 1e-9);
        expect(Math.abs(now.y - axis)).toBeLessThanOrEqual(travel.y / 2 + 1e-9);
        expect([now.nose <= s.nose + 1e-9, now.nose > table.z + 0.1]).toEqual([true, true]);
        if (p.lines[i].how === 'cut' && cycle > 40) expect(Math.hypot(now.x - last.x, now.y - last.y, now.nose - last.nose) / dt).toBeLessThan(0.42);
        last = now;
      }
    }
  });

  it('lets someone stand in front of it, and has its door slide behind the front', () => {
    const [at] = mill.stands!(it_), [from] = cutOf(s);
    expect([at.x > s.front + 0.25, Math.abs(at.yaw)]).toEqual([true, Math.PI]);
    for (const open of [0, 0.3, 1]) for (const d of of(mill.solids(it_, { ...IDLE, door: open }), 'door')) {
      expect(d.at.x + d.size[0] / 2).toBeLessThan(s.front - DOOR.behind + 1e-9);
      expect(Math.abs(d.at.y) + d.size[1] / 2).toBeLessThan(s.width / 2 - 0.045);
    }
    expect(from).toBeGreaterThan(-s.width / 2);
  });
});

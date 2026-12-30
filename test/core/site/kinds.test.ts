/** What holds for every kind of item, whoever wrote it. */
import { describe, expect, it } from 'vitest';
import { type GoodId, newGood } from '@/core/site/goods';
import type { Field, Kind, Solid } from '@/core/site/kind';
import { GROUPS, isUsed, kindOf, made } from '@/core/site/kinds';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { covers } from '@/core/site/solids';
import type { Setting, Site } from '@/core/site/types';

const KINDS = GROUPS.flatMap((g) => g.kinds.map((k) => ({ ...k, of: g.id })));

/** An item as it comes, at its smallest, at its largest, and with every choice. */
function variants({ fields }: Kind): Record<string, Setting>[] {
  const all = Object.entries(fields as Record<string, Field>);
  const at = (end: 'min' | 'max') => Object.fromEntries(all.flatMap(([k, f]): [string, Setting][] => (f.type === 'number' ? [[k, f[end]]] : f.type === 'switch' ? [[k, end === 'max']] : [])));
  return [{}, at('min'), at('max'), ...all.flatMap(([k, f]) => (f.type === 'choice' ? f.options.map(([v]) => ({ [k]: v })) : []))];
}
const alone = (kind: Kind, set = {}): Site => ({ id: 's', name: 'Test', items: [{ id: `${kind.id}-1`, kind: kind.id, at: { x: 0, y: 0, yaw: 0 }, set }] });
const shape = ({ part, shape, size, top, moves }: Solid) => JSON.stringify([part, shape, size, top, moves]);
const spoken = (text: string) => !!text.trim() && !/[!—]|\s{2}/.test(text);

describe.each(KINDS)('$id', (kind) => {
  it('belongs to its group, and says what it is in a few words', () => {
    expect(kind.group).toBe(kind.of);
    expect(kind.label.length).toBeLessThanOrEqual(24);
    expect(kind.hint.length).toBeLessThanOrEqual(60);
    for (const f of Object.values(kind.fields) as Field[]) expect([f.label, f.label.length <= 26, spoken(f.label) && spoken(f.hint ?? 'x')]).toEqual([f.label, true, true]);
    expect([kind.label, kind.hint].every(spoken)).toBe(true);
  });

  it('starts every setting where it can be', () => {
    for (const [key, f] of Object.entries(kind.fields as Record<string, Field>)) {
      if (f.type === 'number') expect([key, f.start >= f.min && f.start <= f.max && f.step > 0]).toEqual([key, true]);
      if (f.type === 'choice') expect(f.options.map(([v]) => v)).toContain(f.start);
    }
  });

  it('stands on the floor in one piece at every size', () => {
    for (const set of variants(kind)) {
      const it = made(kind, { set }), solids = kind.solids(it);
      for (const s of solids) {
        expect([s.part, Object.values(s.at).every((v) => v === undefined || Number.isFinite(v)), s.size.every((v) => v > 0 && Number.isFinite(v))]).toEqual([s.part, true, true]);
        expect(s.at.z).toBeGreaterThanOrEqual(-1e-9);
      }
      for (const p of kind.ports?.(it) ?? []) expect([p.width > 0, p.at.z > 0]).toEqual([true, true]);
      for (const { x, y } of kind.stands?.(it) ?? []) expect(solids.some((s) => s.at.z < 1.8 && covers(s, x, y, 0.25 - 1e-9))).toBe(false);
    }
  });

  it('grows as far as an end of it is dragged', () => {
    const grips = (set: Record<string, Setting>) => kind.grips?.(made(kind, { set })) ?? [];
    grips({}).forEach(({ field, per, at, across }, i) => {
      const f = (kind.fields as Record<string, Field>)[field], start = f.type === 'number' ? f.start : NaN, by = f.type === 'number' ? (start + f.step <= f.max ? f.step : -f.step) : NaN;
      const was = grips({}), now = grips({ [field]: start + by }), gap = (g: typeof was) => (g[i].at.x - g[across].at.x) * Math.cos(at.yaw) + (g[i].at.y - g[across].at.y) * Math.sin(at.yaw);
      expect([field, gap(now) - gap(was)]).toEqual([field, expect.closeTo(by / per, 9)]);
    });
  });

  it('runs a minute by itself, keeps its shape, and remembers in plain data', () => {
    for (const set of variants(kind)) {
      const plant = new Plant(alone(kind, set)), id = `${kind.id}-1`, { it } = plant.turn(id)!;
      const was = kind.solids(it, plant.memory(id)).map(shape);
      for (let i = 0; i < 600; i++) plant.advance(0.1);
      expect(kind.solids(it, plant.memory(id)).map(shape)).toEqual(was);
      if (!kind.runs) continue;
      const m = plant.memory(id), says = plant.says(id)!;
      expect(JSON.parse(JSON.stringify(m))).toEqual(m);
      expect([says.text, spoken(says.text) && says.text.length <= 48]).toEqual([says.text, true]);
    }
  });

  it('takes goods exactly where it says they come to lie, within reach of someone who works there', () => {
    const id = `${kind.id}-1`, stands = kind.stands?.(made(kind, { set: {} })) ?? [];
    const taken = (Object.keys(GOODS) as GoodId[]).filter((what) => {
      const plant = new Plant(alone(kind)), good = plant.make(what, id, { x: 50, y: 0, z: 0, yaw: 0 });
      plant.move(good, null);
      const places = plant.places(good, id), [at] = places;
      if (!at) return false;
      if (stands.length) expect([what, places.some((p) => stands.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 1.1))]).toEqual([what, true]);
      const off = () => { const p = plant.poseOf(good); return Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z); };
      expect([what, plant.put(good, id, at), good.on, off() < 1e-4]).toEqual([what, true, id, true]);
      plant.advance(1 / 60);
      expect(off()).toBeLessThan(0.05);
      return true;
    });
    const says = kind.nests && !kind.stock ? Object.keys(GOODS).some((what) => kind.nests!(made(kind, { set: {} }), newGood(what as GoodId)).length) : kind.solids(made(kind, { set: {} })).some((s) => s.top) && !kind.nests;
    if (says) expect(taken).not.toEqual([]);
  });
});

it('something is of use to an item while its choice is one of those it is for, or always', () => {
  const when = ['walks', 'back', 'round'] as const;
  expect([isUsed(when, { walks: 'round' }), isUsed(when, { walks: 'back' }), isUsed(when, { walks: 'about' }), isUsed(when, {}), isUsed(undefined, {})]).toEqual([true, true, false, false, true]);
});

it('one that is drawn by its corners only sometimes has none else, whatever it has kept', () => {
  const kind = kindOf('passer')!, path = [[0, 0], [2, 0]] as const, of = (walks?: string, kept?: typeof path) => made(kind, { set: walks ? { walks } : {}, path: kept }).path;
  expect([of('about', path), of('about'), of('round', path), of(undefined, path), of('back')]).toEqual([[], [], path, path, kind.path]);
});

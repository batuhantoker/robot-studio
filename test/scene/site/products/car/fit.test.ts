import * as THREE from 'three';
import { expect, it } from 'vitest';
import { type Stretch, off, piece } from '@/core/site/products/car/body/path';
import { WHEEL } from '@/core/site/products/car/body/surface';
import { CAR } from '@/core/site/products/car/car';
import { ACROSS, WINDOWS } from '@/core/site/products/car/lines/across';
import { CORNERS, LINES, arch } from '@/core/site/products/car/lines/side';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';
import { straight } from '@/scene/site/products/car/sheet/net';
import { drawWhole } from '@/scene/site/products/draw';
import { Sheets } from '../../../../support/site/sheets';

const L = LINES, W = WINDOWS, SHUT = 0.008, drawCar = (done: readonly string[]) => drawWhole(CAR, done);
const kept = new Map<PanelId, Sheets>();
const sheets = (id: PanelId): Sheets => { if (!kept.has(id)) kept.set(id, new Sheets(drawCar([id]))); return kept.get(id)!; };

/** Lines where two panels meet, and which. */
const MEET: Record<string, [Stretch, PanelId, PanelId]> = {
  'under the front door': [L.sillFront, 'side-left', 'door-front-left'], 'before the front door': [L.front, 'side-left', 'door-front-left'],
  'at the front pillar': [L.pillar, 'side-left', 'door-front-left'], 'over the front door': [L.overFront, 'side-left', 'door-front-left'],
  'under the rear door': [L.sillRear, 'side-left', 'door-rear-left'], 'behind the rear door': [L.rear, 'side-left', 'door-rear-left'],
  'over the rear door': [L.overRear, 'side-left', 'door-rear-left'], 'behind its window': [L.behind, 'side-left', 'door-rear-left'],
  'between the doors': [L.doors, 'door-front-left', 'door-rear-left'], 'at the post': [L.post, 'door-front-left', 'door-rear-left'],
  'beside the bonnet': [L.bonnet, 'side-left', 'bonnet'], 'before the bonnet': [ACROSS.lip, 'bonnet', 'bumper-front'],
  'over the front lamp, inside': [L.lash, 'bonnet', 'bumper-front'], 'over the front lamp, outside': [L.brow, 'side-left', 'bumper-front'],
  'behind the front lamp': [L.cheek, 'side-left', 'bumper-front'], 'down to the front arch': [straight(arch(WHEEL.front, 25), CORNERS.cheek), 'side-left', 'bumper-front'],
  'beside the rear window': [L.hatch, 'side-left', 'tailgate'], 'under its corner': [L.hip, 'side-left', 'tailgate'],
  'behind the roof': [ACROSS.back, 'roof', 'tailgate'], 'under the tailgate': [ACROSS.sole, 'tailgate', 'bumper-rear'],
  'beside the tailgate': [L.inner, 'tailgate', 'bumper-rear'], 'over the rear lamp': [L.crown, 'side-left', 'bumper-rear'],
  'under the rear lamp': [L.jaw, 'side-left', 'bumper-rear'], 'down to the rear arch': [straight(arch(WHEEL.rear, 155), CORNERS.heel), 'side-left', 'bumper-rear'],
  'beside the windscreen': [L.screen, 'side-left', 'windscreen'], 'over the windscreen': [ACROSS.header, 'roof', 'windscreen'],
  'over the front pane': [W.front.over, 'door-front-left', 'windows-left'], 'under the front pane': [W.front.under, 'door-front-left', 'windows-left'],
  'over the rear pane': [W.rear.over, 'door-rear-left', 'windows-left'], 'under the rear pane': [W.rear.under, 'door-rear-left', 'windows-left'],
  'beside the pane behind': [W.back.side, 'tailgate', 'window-rear'], 'over the pane behind': [W.back.over, 'tailgate', 'window-rear'],
  'under the pane behind': [W.back.under, 'tailgate', 'window-rear'],
};

it.each(Object.entries(MEET))('leaves no more than a shut line %s', (_, [line, a, b]) => {
  // Between their folded edges, 5 mm down; not quite to the ends, where a third panel comes in.
  const inner = off(piece(line, 0.03, 0.97), 0, 0.005), wide = Array.from({ length: 80 }, (_, i) => inner(i / 79)).map((p) => sheets(a).from(p) + sheets(b).from(p));
  expect(Math.max(...wide)).toBeLessThan(SHUT);
});

it('lays the roof on the sides in a channel, without a gap to look through', () => {
  for (let i = 1; i < 60; i++) {
    const p = L.roof(i / 60), far = [sheets('roof').from(p), sheets('side-left').from(p)];
    expect(Math.max(...far)).toBeLessThan(0.0105);
  }
});

/** Those that are welded or bolted lie on each other. */
const JOINED = new Set(['floor side-left', 'floor side-right', 'roof side-left', 'roof side-right', 'door-front-left windows-left', 'door-front-right windows-right']);

/** The five studs of a hub reach into its wheel. */
const isStud = (a: PanelId, b: PanelId, { x, z }: THREE.Vector3) => a === 'floor' && b.startsWith('wheel') && [WHEEL.front, WHEEL.rear].some((at) => Math.hypot(x - at, z - WHEEL.z) < WHEEL.nuts + 0.01);

it('lets no panel run through another', () => {
  const ids = Object.keys(PANELS) as PanelId[], crossed: string[] = [];
  for (const [i, a] of ids.entries()) for (const b of ids.slice(i + 1)) {
    const deep = JOINED.has([a, b].sort().join(' ')) ? 0.0025 : 0.001, places = [...sheets(a).through(sheets(b), deep), ...sheets(b).through(sheets(a), deep)].filter((p) => !isStud(a, b, p));
    if (places.length) crossed.push(`${a} and ${b} at ${places[0].toArray().map((v) => v.toFixed(3)).join(' ')}`);
  }
  expect(crossed).toEqual([]);
});

/** How far behind its like each stands in the racks beside the line (m). */
const RACKS: [PanelId, number][] = [['side-left', 0.24], ['door-front-left', 0.27], ['door-rear-left', 0.27], ['windscreen', 0.14], ['window-rear', 0.14], ['windows-left', 0.27], ['bumper-front', 0.15], ['bumper-rear', 0.15]];

it.each(RACKS)('lets %s stand %f m behind its like in a rack, and come out straight', (id, far) => {
  for (const out of [0, 0.05, 0.15, 0.3]) {
    const next = new THREE.Group().add(drawCar([id]));
    next.position.fromArray(PANELS[id].hold.n).multiplyScalar(-far - out);
    const behind = new Sheets(next);
    expect([...sheets(id).through(behind, 0.001), ...behind.through(sheets(id), 0.001)].map((p) => p.toArray())).toEqual([]);
  }
});

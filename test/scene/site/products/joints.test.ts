import * as THREE from 'three';
import { expect, it } from 'vitest';
import { add, scale } from '@/core/math/linear/vec';
import { BEAD } from '@/core/site/products/bead';
import { CAR } from '@/core/site/products/car/car';
import { PANE } from '@/core/site/products/car/joints/flanges';
import { glueLines } from '@/core/site/products/car/joints/glue';
import { weldSpots } from '@/core/site/products/car/joints/spots';
import type { PanelId } from '@/core/site/products/car/panels';
import { upTo } from '@/core/site/products/steps';
import { drawPart, drawWhole } from '@/scene/site/products/draw';
import { Sheets } from '../../../support/site/sheets';

const drawCar = (done: readonly string[]) => drawWhole(CAR, done), drawPanel = (id: PanelId, done?: readonly string[]) => drawPart(`car/${id}`, done);
const triangles = (o: THREE.Object3D): number => new Sheets(o).tris.length;

it('has every weld spot on both sheets it joins', () => {
  const sheets = new Map(['floor', 'side-left', 'side-right', 'roof'].map((id) => [id, new Sheets(drawCar([id]))]));
  const off = weldSpots().map(({ id, p, joins }) => [id, ...joins.map((panel) => sheets.get(panel)!.from(p))] as const).filter(([, a, b]) => a > 0.002 || b > 0.004);
  expect(off).toEqual([]);
});

const PANES = [['windscreen', ['floor', 'side-left', 'side-right', 'roof']], ['window-rear', ['tailgate']]] as const;
it.each(PANES)('lays the glue on the inner face of the %s, over the flange it is pressed on', (pane, behind) => {
  const glass = new Sheets(drawCar([pane])), frame = behind.map((id: PanelId) => new Sheets(drawCar([id])));
  for (const { p, n } of glueLines()[pane]) {
    expect(glass.from(p)).toBeLessThan(0.0025);
    // Its ridge reaches further than the flange, so that it is squeezed there.
    const flange = Math.min(...frame.map((s) => s.from(add(p, scale(n, BEAD.high)))));
    expect(flange).toBeLessThan(BEAD.high - (PANE.deep + PANE.thick) / 2);
  }
});

it('shows the spots on bare steel only, and the glue only on a pane that has it', () => {
  const bare = triangles(drawCar(upTo(CAR, 'welded'))), before = triangles(drawCar(upTo(CAR, 'roof')));
  expect(bare - before).toBe(6 * weldSpots().length);
  expect(triangles(drawCar(['floor', 'welded', 'painted']))).toBe(triangles(drawCar(['floor'])));
  expect(triangles(drawPanel('windscreen', ['glued'])) - triangles(drawPanel('windscreen'))).toBe(4 * glueLines().windscreen.length);
  expect(triangles(drawPanel('roof', ['glued']))).toBe(triangles(drawPanel('roof')));
});

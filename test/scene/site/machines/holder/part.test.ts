/** The part in a holder shows on its front what each spot of it has got. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { countOf, patchOf } from '@/core/site/surface/patch';
import { SHAPES, type ShapeId } from '@/core/site/surface/shapes';
import { type Work, newWork } from '@/core/site/surface/work';
import { sheetOf } from '@/scene/site/machines/holder/part';

const THICK = 0.01, patch = patchOf('panel', 0.6, 0.4, { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] }), all = countOf(patch);
const coat = (from = 0) => Array.from({ length: all }, (_, i) => (i >= from ? 1 : 0));

/** Red, green and blue of its corners on the front, or on the back. */
function tones(mesh: THREE.Mesh, isBack = false): string[] {
  const { position, color, normal } = mesh.geometry.attributes, out: string[] = [];
  for (let i = 0; i < position.count; i++) if (isBack ? normal.getZ(i) < -0.9 : normal.getZ(i) > 0.9) out.push([color.getX(i), color.getY(i), color.getZ(i)].map((v) => v.toFixed(3)).join());
  return out;
}
const shown = (coats: Work['coats']) => { const sheet = sheetOf(patch, THICK); sheet.show({ ...newWork(), changes: 1, coats }); return sheet.mesh; };
const [bare, sanded, painted, scanned] = [{}, { sand: coat() }, { sand: coat(), paint: coat() }, { scan: coat() }].map((c) => tones(shown(c)));

describe('the part in a holder', () => {
  it('has another colour for each thing that was done to it, the last one on top', () => {
    const first = [bare, sanded, painted, scanned].map((t) => { expect(new Set(t).size).toBe(1); return t[0]; });
    expect(new Set(first).size).toBe(4);
    const [r, , b] = painted[0].split(',').map(Number);
    expect(b).toBeGreaterThan(2 * r);
  });

  it('shows it where it was done, and never on its back', () => {
    const half = shown({ paint: coat(all / 2) }), front = tones(half), share = front.filter((t) => t === bare[0]).length / front.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
    expect(tones(half, true)).toEqual(tones(shown({}), true));
  });

  it('is only painted anew once something has changed', () => {
    const sheet = sheetOf(patch, THICK), color = sheet.mesh.geometry.attributes.color as THREE.BufferAttribute, work = { ...newWork(), changes: 3, coats: { sand: coat() } };
    sheet.show(work);
    const { version } = color;
    sheet.show(work);
    expect(color.version).toBe(version);
    sheet.show({ ...work, changes: 4 });
    expect(color.version).toBeGreaterThan(version);
  });

  it.each(Object.keys(SHAPES) as ShapeId[])('is closed all round and as thick as it should be: %s', (id) => {
    const { mesh } = sheetOf(patchOf(id, 0.6, 0.4, { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] }), THICK), at = mesh.geometry.attributes.position, tri = mesh.geometry.index!, p = (i: number) => new THREE.Vector3().fromBufferAttribute(at, tri.getX(i));
    let holds = 0, area = 0;
    for (let i = 0; i < tri.count; i += 3) {
      const [a, b, c] = [p(i), p(i + 1), p(i + 2)], side = b.clone().sub(a).cross(c.clone().sub(a));
      holds += a.dot(b.clone().cross(c)) / 6;
      if (side.z > 0) area += side.length() / 2;
    }
    expect(holds / (area * THICK)).toBeGreaterThan(0.9);
    expect(holds / (area * THICK)).toBeLessThan(1.1);
  });
});

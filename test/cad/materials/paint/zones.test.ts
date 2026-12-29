/** A shape cut into zones for coats of their own: each triangle in one of them, and cut only once for robots that are the same. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Region } from '@/cad/materials/paint/table';
import { zonesOf } from '@/cad/materials/paint/zones';

const HERE = new THREE.Matrix4(), DRUM = new THREE.CylinderGeometry(1, 1, 2, 48).rotateX(Math.PI / 2), ALL = DRUM.index!.count / 3;
const many = (shape: THREE.BufferGeometry | null): number => (shape ? shape.attributes.position.count / 3 : 0);
const cut = (regions: Region[], matrix = HERE) => zonesOf(DRUM, matrix, regions), counts = (...regions: Region[]) => [...cut(regions).pieces, cut(regions).rest].map(many);
const above: Region = { box: [[-9, -9, 0.9], [9, 9, 9]] }, side: Region = { through: [[1, 0, 0]] }, ends: Region = { surfaces: [[-2, -2, 0.5], [2, 2, 2]] };

describe('the zones of a shape', () => {
  it('are what lies in a box, the whole surface through a place, or the surfaces within one', () => {
    expect([counts(above), counts(side), counts(ends)]).toEqual([[48, ALL - 48], [96, ALL - 96], [48, ALL - 48]]);
  });

  it('have each triangle once: the first that takes it has it, with the way it faces', () => {
    const { pieces: [top, round, again], rest } = cut([ends, side, ends]);
    expect([many(top), many(round), again, many(rest)]).toEqual([48, 96, null, 48]);
    expect(top!.attributes.normal.array.filter((_, i) => i % 3 === 2).every((z) => z > 0.99)).toBe(true);
  });

  it('are found where the mesh is, not where its shape was drawn', () => {
    expect(many(cut([above], new THREE.Matrix4().makeTranslation(0, 0, 5)).pieces[0])).toBe(ALL);
    expect(cut([above], new THREE.Matrix4().makeTranslation(0, 0, -5)).pieces[0]).toBeNull();
  });

  it('are the same ones for the next robot like it, and others for any that differs', () => {
    const was = cut([side, above]);
    expect(cut([{ ...side }, { ...above }], HERE.clone())).toBe(was);
    expect([cut([above, side]), cut([side, above], new THREE.Matrix4().makeTranslation(0, 0, 1)), zonesOf(DRUM.clone(), HERE, [side, above])].filter((one) => one === was)).toEqual([]);
  });
});

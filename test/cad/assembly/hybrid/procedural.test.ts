/** A twin's joint and link drawn by us, where they no longer match the CAD. */
import type * as THREE from 'three';
import { expect, it } from 'vitest';
import { proceduralLink } from '@/cad/assembly/hybrid/procedural';
import { type ModuleInfo, moduleOf } from '@/cad/assembly/types';
import { MaterialSet } from '@/cad/materials/library';
import { presetSpec } from '../../../support/fixtures';

it('have a name for all that is drawn', () => {
  const link = { ...presetSpec('spatial_6link').links[1], name: 'elbow', offset: [0.3, 0, 0] as [number, number, number] };
  const mats = new MaterialSet(), modules: ModuleInfo[] = [], drawn = new Set<string | null>();
  const { stages } = proceduralLink(link, 1, mats, [0, 1], [], modules);
  stages.forEach((stage) => stage.traverse((o) => void ((o as THREE.Mesh).isMesh && drawn.add(moduleOf(o)))));
  expect(drawn).toEqual(new Set(modules.map((m) => m.id)));
  expect(modules.map((m) => m.label)).toEqual(['elbow', 'elbow link']);
  mats.dispose();
});

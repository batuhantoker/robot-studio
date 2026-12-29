/** Recolours an imported robot at load from its real scheme; the model files stay as they are. */
import * as THREE from 'three';
import { type Assembly, type ModuleInfo, moduleOf } from '../../assembly/types';
import { partOf, tag } from '../../common/part';
import { type Coat, PAINT, type PaintRule } from './table';
import { zonesOf } from './zones';

const rgba = (hex: string) => [...new THREE.Color(hex).convertLinearToSRGB().toArray(), 1];
const coatOf = (assembly: Assembly, { finish, color }: Coat) => assembly.mats.finish(finish, rgba(color));

function claims(rule: PaintRule, mesh: THREE.Mesh, module: ModuleInfo, tips: Map<number, number>): boolean {
  if (rule.name && !rule.name.test(module.label) && !rule.name.test(mesh.name)) return false;
  const limb = module.limb ?? 0;
  if (rule.at === 'base') return limb < 0;
  return rule.at !== 'tip' || module.joints.includes(tips.get(limb) ?? -1);
}

/** A second mesh per coat, not a material group: the Cutaway swaps one material per mesh. Gives all shapes that it has now. */
function carve(mesh: THREE.Mesh, zones: PaintRule[], assembly: Assembly): THREE.BufferGeometry[] {
  mesh.updateMatrix();
  const { label, explode } = partOf(mesh)!, { pieces, rest } = zonesOf(mesh.geometry, mesh.matrix, zones.map((z) => z.within!));
  pieces.forEach((shape, k) => {
    if (!shape) return;
    const { coat } = zones[k], piece = new THREE.Mesh(shape, coatOf(assembly, coat));
    piece.name = mesh.name;
    piece.position.copy(mesh.position);
    piece.quaternion.copy(mesh.quaternion);
    piece.castShadow = piece.receiveShadow = true;
    tag(piece, { label, layer: 'housing', explode, material: coat.finish });
    mesh.parent!.add(piece);
  });
  mesh.geometry = rest;
  return [...pieces, rest].filter((shape) => shape !== null);
}

export const creaseOf = (id: string): number | undefined => PAINT[id]?.crease;

/** `own` are the modules that are this robot's, under its own names, where it shares the model with another. */
export function paintAssembly(assembly: Assembly, robot: { id: string; maker: string }, own = assembly.modules): void {
  const modules = new Map(own.map((m) => [m.id, m]));
  // Only a body's own meshes: fitted tools sit in nested groups and keep their materials.
  const parts = assembly.root.children.flatMap((body) => body.children)
    .filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh && partOf(o)?.layer === 'housing' && modules.has(moduleOf(o) ?? ''));
  // A maker's row is for colourless models: one that already has colour keeps it.
  const scheme = PAINT[robot.id] ?? (parts.some((m) => partOf(m)?.material === 'paint') ? undefined : PAINT[robot.maker]);
  if (!scheme) return;
  const tips = new Map<number, number>();
  for (const m of own) for (const j of m.joints) tips.set(m.limb ?? 0, Math.max(tips.get(m.limb ?? 0) ?? -1, j));
  const made: THREE.BufferGeometry[] = [];
  for (const mesh of parts) {
    const meta = partOf(mesh);
    const module = modules.get(moduleOf(mesh) ?? '');
    if (!meta || !module) continue;
    const mine = scheme.parts?.filter((r) => claims(r, mesh, module, tips)) ?? [];
    const rule = mine.find((r) => !r.within);
    const zones = mine.filter((r) => r.within);
    if (!rule && !zones.length && meta.material === 'glass') continue;
    const coat = rule?.coat ?? scheme.body;
    mesh.material = coatOf(assembly, coat);
    meta.material = coat.finish;
    if (zones.length) made.push(...carve(mesh, zones, assembly));
  }
  if (!made.length) return;
  const dispose = assembly.dispose;
  assembly.dispose = () => {
    made.forEach((g) => g.dispose());
    dispose.call(assembly);
  };
}

/** What the build bakes: every preset with design data. A robot with none is one being edited, and meshes live as a draft. */
import { buildSpecAssembly } from '../../../cad/assembly/spec/build';
import { encodeBake } from '../../../cad/parts/castings/bake/file';
import { recordBake, specKey } from '../../../cad/parts/castings/bake/store';
import { PRESETS } from './load';

/** The one most people see first is first. */
const FIRST = 'puma560';

export const toBake = (): string[] => PRESETS.filter((p) => p.spec.design).map((p) => p.id).sort((a, b) => Number(b === FIRST) - Number(a === FIRST));

export function bakePreset(id: string): { key: string; data: Uint8Array } {
  const { spec } = PRESETS.find((p) => p.id === id)!;
  return { key: specKey(spec), data: encodeBake(recordBake(spec, () => buildSpecAssembly(spec).dispose())) };
}

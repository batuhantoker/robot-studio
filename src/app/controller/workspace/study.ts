/** The robot's workspace study: every limb sampled, merged, summarized; recomputed only when stale. */
import { ARM } from '../../../cad/assembly/mjcf/attach';
import { mergeSamples } from '../../../core/analysis/workspace/merge';
import { type WorkspaceSamples, sampleWorkspace } from '../../../core/analysis/workspace/sample';
import { type WorkspaceSummary, summarize } from '../../../core/analysis/workspace/summary';
import { type SurfaceMesh, occupancy, surfaceMesh, sweptCloud } from '../../../core/analysis/workspace/volume';
import { type Vec3, norm, sub } from '../../../core/math/linear/vec';
import { readBodies } from '../../../physics/extract/bodies';
import { state } from '../../../physics/runtime/arrays';
import type { RobotSession } from '../../robots/session';

export interface WorkspaceStudy {
  key: string;
  samples: WorkspaceSamples;
  summary: WorkspaceSummary;
  /** Boundary of the reachable volume. */
  shell: SurfaceMesh;
  limbs: number;
  /** An arm on a base: its reach is from its own foot. */
  mounted: boolean;
}

/** Where the arm of a robot built from parts stands. */
function footOf({ handle }: RobotSession): Vec3 {
  const { id } = readBodies(handle).find((b) => b.name.startsWith(ARM))!, { xpos } = state(handle.data);
  return [xpos[3 * id], xpos[3 * id + 1], xpos[3 * id + 2]];
}

/** Robot and which of its limbs: any sample count of the same study is still that study. */
export const studyKey = (s: RobotSession, only?: number) => `${s.id}#${s.limbs.length}#${only ?? 'all'}`;

/** `only` samples a single limb (the focused hand, say) instead of the whole robot. */
export function runStudy(s: RobotSession, count: number, only?: number): WorkspaceStudy | null {
  // The base of a robot built from parts carries its arm to the work: wheels reach nothing, and would count as stuck.
  const arm = s.limbs.filter((l) => l.role === 'arm'), all = arm.length ? arm : s.limbs;
  const limbs = (only === undefined ? all : s.limbs.slice(only, only + 1)).filter((l) => l.chain.joints.length);
  if (!limbs.length) return null;
  const mounted = limbs[0].role === 'arm', foot = mounted ? footOf(s) : null;
  const per = Math.max(600, Math.round(count / limbs.length));
  const parts = limbs.map((l, i) => {
    const limits = l.index.map((j) => s.torqueLimits[j]);
    const part = sampleWorkspace(l.chain, per, limits.some((x) => x > 0) ? limits : null, 1 + i);
    return foot ? { ...part, reach: part.points.map((p) => norm(sub(p, foot))) } : part;
  });
  const samples = mergeSamples(parts);
  // A fixed budget: the voxel grid, not the analysis sample count, limits the shell's detail.
  const shellPer = Math.max(1500, Math.round(6000 / limbs.length));
  const cloud = limbs.flatMap((l, i) => sweptCloud(l.chain, shellPer, 32, 101 + i));
  const shell = surfaceMesh(occupancy(cloud));
  return { key: studyKey(s, only), samples, summary: summarize(samples), shell, limbs: limbs.length, mounted };
}

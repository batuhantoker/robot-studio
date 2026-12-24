/** Keeps what is coming up in view: a pendulum's swing, a whole-body clip, the stops of a path. */
import * as THREE from 'three';
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { limbQ } from '../../../core/chain/limbs/types';
import { applyTransform } from '../../../core/math/linear/transform';
import { barsOf } from '../../../core/motion/generators/double-pendulum';
import type { MotionClip } from '../../../core/motion/types';
import { isPendulum } from '../../../core/robot/config/pendulum';
import type { Viewport } from '../../../scene/viewport/viewport';
import type { RobotSession } from '../../robots/session';
import type { Studio } from './studio';

/** A pendulum sweeps a whole circle, most of it outside the framing of the pose it stands in. */
export function keepSwingInView(viewport: Viewport, { spec }: RobotSession): void {
  const bars = isPendulum(spec) ? barsOf(spec!) : null;
  if (!bars) return;
  const r = bars.l[0] + bars.l[1], [x, y, z] = spec!.base;
  viewport.keepPlacedInView(Array.from({ length: 16 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 8), y, z + r * Math.sin((i * Math.PI) / 8)]));
}

/** A raised hand can leave the framing of the robot at rest. */
export function keepClipInView(viewport: Viewport, { limbs }: RobotSession, clip: MotionClip, body: NonNullable<MotionClip['body']>): void {
  const span = clip.period + (clip.lead ?? 0);
  viewport.keepPlacedInView(Array.from({ length: 24 }, (_, i) => (span * i) / 24).flatMap((t) => {
    const q = clip.at(t), B = body(t);
    return limbs.map((l) => applyTransform(B, chainFrames(l.chain, limbQ(l, q)).tip.p));
  }));
}

/** Reframe on every stop when the given one (or any) would be off-screen; paths often leave the robot's framing. */
export function keepStopsInView({ viewport, overlays, analysis }: Pick<Studio, 'viewport' | 'overlays' | 'analysis'>, only?: number): void {
  const world = (p: readonly number[]) => overlays.group.localToWorld(new THREE.Vector3(p[0], p[1], p[2]));
  const tips = analysis.stopTips();
  const check = only === undefined ? tips : tips.slice(only, only + 1);
  if (check.length) viewport.keepInView(check.map(world), tips.map(world));
}

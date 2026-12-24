/** Effector kind → CAD builder. Register a builder here to add a new kind of tool. */
import type { EffectorKind } from '../../core/robot/schema/types';
import { cartonClamp } from '../parts/effectors/carton-clamp';
import { magneticGripper } from '../parts/effectors/magnet';
import { parallelGripper } from '../parts/effectors/parallel';
import { sprayGun } from '../parts/effectors/spray-gun';
import { suctionCup } from '../parts/effectors/suction';
import { threeFingerGripper } from '../parts/effectors/three-finger';
import { glueDispenser } from '../parts/effectors/dispenser';
import { toolFlange } from '../parts/effectors/flange';
import { orbitalSander } from '../parts/effectors/sander';
import { screwdriver } from '../parts/effectors/screwdriver';
import { softGripper } from '../parts/effectors/soft-gripper';
import { millingSpindle } from '../parts/effectors/spindle';
import { weldingTorch } from '../parts/effectors/torch';
import { vacuumPad } from '../parts/effectors/vacuum-pad';
import type { EffectorBuilder } from '../parts/effectors/types';

export const EFFECTOR_BUILDERS: Record<EffectorKind, EffectorBuilder> = {
  parallel: parallelGripper,
  three_finger: threeFingerGripper,
  soft_gripper: softGripper,
  carton_clamp: cartonClamp,
  suction: suctionCup,
  vacuum_pad: vacuumPad,
  magnet: magneticGripper,
  torch: weldingTorch,
  spindle: millingSpindle,
  screwdriver,
  sander: orbitalSander,
  dispenser: glueDispenser,
  spray_gun: sprayGun,
  flange: toolFlange,
};

/** Effector kind → CAD builder. Register a builder here to add a new kind of tool. */
import type { EffectorKind } from '../../core/robot/schema/types';
import { toolFlange } from '../parts/effectors/flange';
import { cartonClamp } from '../parts/effectors/grippers/carton-clamp';
import { magneticGripper } from '../parts/effectors/grippers/magnet';
import { panelGripper } from '../parts/effectors/grippers/panel-gripper';
import { parallelGripper } from '../parts/effectors/grippers/parallel';
import { softGripper } from '../parts/effectors/grippers/soft-gripper';
import { suctionCup } from '../parts/effectors/grippers/suction';
import { threeFingerGripper } from '../parts/effectors/grippers/three-finger';
import { vacuumPad } from '../parts/effectors/grippers/vacuum-pad';
import { wheelGripper } from '../parts/effectors/grippers/wheel-gripper';
import { glueDispenser } from '../parts/effectors/process/dispenser';
import { orbitalSander } from '../parts/effectors/process/sander';
import { laserScanner } from '../parts/effectors/process/scanner';
import { screwdriver } from '../parts/effectors/process/screwdriver';
import { millingSpindle } from '../parts/effectors/process/spindle';
import { sprayGun } from '../parts/effectors/process/spray-gun';
import { weldingTorch } from '../parts/effectors/process/torch';
import { weldGun } from '../parts/effectors/process/weld-gun';
import type { EffectorBuilder } from '../parts/effectors/types';

export const EFFECTOR_BUILDERS: Record<EffectorKind, EffectorBuilder> = {
  parallel: parallelGripper,
  three_finger: threeFingerGripper,
  soft_gripper: softGripper,
  carton_clamp: cartonClamp,
  suction: suctionCup,
  vacuum_pad: vacuumPad,
  panel_gripper: panelGripper,
  wheel_gripper: wheelGripper,
  magnet: magneticGripper,
  torch: weldingTorch,
  weld_gun: weldGun,
  spindle: millingSpindle,
  screwdriver,
  sander: orbitalSander,
  dispenser: glueDispenser,
  spray_gun: sprayGun,
  scanner: laserScanner,
  flange: toolFlange,
};

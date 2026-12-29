/** What the last link carries. Studio-only and visual: the tool point stays the spec's `tool` vector. */
import type { EffectorKind } from '../schema/types';

export interface EffectorInfo {
  kind: EffectorKind;
  label: string;
  use: string;
  /** Can it hold an object? */
  grips: boolean;
}

export const EFFECTOR_KINDS: Record<EffectorKind, EffectorInfo> = {
  parallel: { kind: 'parallel', grips: true, label: 'Parallel gripper', use: 'Two jaws for boxes and machined parts' },
  three_finger: { kind: 'three_finger', grips: true, label: 'Three-finger gripper', use: 'Self-centring grip on round parts' },
  soft_gripper: { kind: 'soft_gripper', grips: true, label: 'Soft gripper', use: 'Silicone fingers for food and fragile things' },
  carton_clamp: { kind: 'carton_clamp', grips: true, label: 'Carton clamp', use: 'Two wide plates for cartons and crates' },
  suction: { kind: 'suction', grips: true, label: 'Vacuum cup', use: 'Cartons, sheet metal and glass' },
  vacuum_pad: { kind: 'vacuum_pad', grips: true, label: 'Vacuum pad', use: 'Fifteen cups for cartons, sheets and trays' },
  panel_gripper: { kind: 'panel_gripper', grips: true, label: 'Panel gripper', use: 'Six cups on springs for car doors, roofs and glass' },
  wheel_gripper: { kind: 'wheel_gripper', grips: true, label: 'Wheel gripper', use: 'Holds a car’s wheel by its tire and bolts it on' },
  magnet: { kind: 'magnet', grips: true, label: 'Magnetic gripper', use: 'Steel plates and blocks, from above' },
  torch: { kind: 'torch', grips: false, label: 'Welding torch', use: 'Arc welding along a seam' },
  weld_gun: { kind: 'weld_gun', grips: false, label: 'Spot welding gun', use: 'Joins two sheets with a spot of melted steel' },
  spindle: { kind: 'spindle', grips: false, label: 'Milling spindle', use: 'Drilling, milling and deburring' },
  screwdriver: { kind: 'screwdriver', grips: false, label: 'Screwdriver', use: 'Drives screws to a set tightness' },
  sander: { kind: 'sander', grips: false, label: 'Orbital sander', use: 'Smooths wood, metal and paint' },
  dispenser: { kind: 'dispenser', grips: false, label: 'Glue dispenser', use: 'Lays a bead of glue or sealant' },
  spray_gun: { kind: 'spray_gun', grips: false, label: 'Paint spray gun', use: 'Coats panels and housings with paint' },
  scanner: { kind: 'scanner', grips: false, label: 'Laser scanner', use: 'Measures the shape of a part all over' },
  flange: { kind: 'flange', grips: false, label: 'Tool flange', use: 'Bare flange; a pointer marks an offset tool point' },
};

export const EFFECTOR_LIST = Object.values(EFFECTOR_KINDS);
export const DEFAULT_EFFECTOR: EffectorKind = 'parallel';
export const isEffectorKind = (v: unknown): v is EffectorKind => typeof v === 'string' && Object.hasOwn(EFFECTOR_KINDS, v);

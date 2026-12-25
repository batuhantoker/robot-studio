// Robotnik mobile bases, from the maker's own repositories.
import { trim } from './trim.mjs';

const DATASHEET = 'https://robotnik.eu/wp-content/uploads/2024/09/Robotnik_Datasheet_RB-ROBOUT_2024_EN.pdf';

// What the model leaves off the hull, placed as in the data sheet's drawing: metres, front to +x, floor at z = 0.
const ENDS = [-1, 1];
const TRIM = trim('', [
  // The hull's corners are 60 mm round, so a slightly wider disc shows as a strip of light round each.
  ...ENDS.flatMap((x) => ENDS.map((y) => ['light', 'cylinder', [0.0606, 0.007], [0.7985 * x, 0.365 * y, 0.28]])),
  ...ENDS.flatMap((y) => [-0.605, 0.603].map((x) => ['light', 'box', [0.072, 0.001, 0.007], [x, 0.425 * y, 0.094]])),
  ...ENDS.flatMap((x) => ENDS.map((y) => ['stop', 'cylinder', [0.015, 0.018], [0.727 * x, 0.425 * y, 0.28], [0.7071, 0.7071, 0, 0]])),
  ['drawer', 'box', [0.16, 0.001, 0.051], [-0.19, -0.425, 0.272]],
  ['drawer', 'box', [0.16, 0.01, 0.039], [-0.19, -0.375, 0.121]],
  ['window', 'box', [0.001, 0.139, 0.039], [0.8585, 0, 0.2825]],
  ['camera', 'box', [0.0015, 0.046, 0.0135], [0.8585, 0, 0.281]],
  // The plates that close the recesses in its top, flush with the frame round them.
  ['cover', 'box', [0.2537, 0.409, 0.0022], [0.5888, 0, 0.3312]],
  ['cover', 'box', [0.2162, 0.409, 0.0022], [0.0848, 0, 0.3312]],
  ...[-0.3107, 0, 0.3107].map((y) => ['cover', 'box', [0.2835, y ? 0.0983 : 0.2103, 0.0022], [-0.559, y, 0.3312]]),
]);

export default [
  {
    slug: 'rb-robout', title: 'Robotnik RB-ROBOUT', vendor: 'Robotnik', category: 'mobile', base: 'mobile', gallery: false,
    tags: ['wheeled', 'mecanum', 'platform', 'industrial'],
    description: 'Low indoor platform from Robotnik that carries 1,000 kg and drives in any direction on four mecanum wheels.',
    mass: { kg: 350, source: DATASHEET }, extraGeoms: TRIM,
    // A 1 mm cube on the floor that marks the frame between the wheels.
    dropGeoms: 'size="0\\.0005 0\\.0005 0\\.0005"',
    // The wheel comes with every ball of its bearings.
    maxFaces: { 'robout_wheel.stl': 30_000 },
    // It is one mesh for all four, but the rollers of these two slant the other way.
    mirror: ['front_right_wheel_link', 'back_left_wheel_link'],
    repo: 'RobotnikAutomation/robotnik_description', xacro: 'robots/rbrobout/rbrobout.urdf.xacro',
    dirs: ['meshes/bases/rbrobout', 'meshes/wheels/mecanum_wheel', 'robots/rbrobout', 'simulators/gazebo_ignition/rbrobout', 'urdf/bases/rbrobout', 'urdf/bodies/rbrobout', 'urdf/wheels/mecanum_wheel'],
    // Left out: the meshes of the camera and the motion sensor, both inside the hull.
    extra: { 'RobotnikAutomation/robotnik_sensors': ['robotnik_sensors/urdf', 'robotnik_sensors/meshes/2d_lidar/sick'] },
    licenseNote: 'The laser scanners come from RobotnikAutomation/robotnik_sensors: BSD-3-Clause, Copyright (c) 2023, Robotnik Automation S.L.',
  },
];

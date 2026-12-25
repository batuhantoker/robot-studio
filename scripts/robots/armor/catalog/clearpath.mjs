// Clearpath mobile bases, from the maker's descriptions for ROS 2.
import { rollers, trim } from './trim.mjs';

const URDF = 'clearpath_platform_description/urdf', MESHES = 'clearpath_platform_description/meshes';
// The maker's generator writes such a call for each robot; its own controllers are for ROS only.
const PLATFORM = { repo: 'clearpathrobotics/clearpath_common', args: { use_platform_controllers: 'false' } };
const ENDS = [-1, 1];

// The stop buttons, scanners and cable holes of the Ridgeback, placed as in the drawings of its manual:
// https://docs.clearpathrobotics.com/docs_robots/indoor_robots/ridgeback/user_manual_ridgeback
const button = (name, x, y, z, r, out) => {
  // The ends of the hull run to a blunt point: this is square to the half of the end that the button is on.
  const nx = 0.978 * x, ny = 0.208 * y;
  return [name, 'cylinder', [r, out / 2], [0.4114 * x + (nx * out) / 2, 0.273 * y + (ny * out) / 2, z], [Math.SQRT1_2, -ny * Math.SQRT1_2, nx * Math.SQRT1_2, 0]];
};
const RIDGEBACK = [
  ...ENDS.flatMap((x) => ENDS.flatMap((y) => [button('collar', x, y, 0.178, 0.0195, 0.004), button('stop', x, y, 0.178, 0.0145, 0.022)])),
  ...ENDS.map((y) => button('button', -1, y, 0.128, 0.01, 0.005)),
  ...ENDS.flatMap((x) => [['scanner', 'cylinder', [0.049, 0.012], [0.395 * x, 0, 0.274]], ['scanner', 'ellipsoid', [0.045, 0.045, 0.036], [0.395 * x, 0, 0.25]]]),
  ...ENDS.map((y) => ['hole', 'cylinder', [0.0415, 0.0005], [0, 0.255 * y, 0.295]]),
];
// The model has plain discs for wheels. The size and the slant are the maker's; how many rollers there are is a guess.
const wheel = (tag, slant) => trim(tag, [
  ...[-0.0365, 0, 0.0365].map((y) => ['hub', 'cylinder', y ? [0.062, 0.002] : [0.044, 0.036], [0, y, 0], [Math.SQRT1_2, Math.SQRT1_2, 0, 0]]),
  ...rollers({ radius: 0.0762, width: 0.07, thick: 0.015, count: 9, slant }),
]);

export default [
  {
    slug: 'ridgeback', title: 'Clearpath Ridgeback', vendor: 'Clearpath Robotics', category: 'mobile', base: 'mobile', gallery: false,
    tags: ['wheeled', 'mecanum', 'platform', 'indoor'],
    description: 'Low indoor platform from Clearpath Robotics that carries 100 kg and drives in any direction on four mecanum wheels.',
    mass: { kg: 135, source: 'https://clearpathrobotics.com/ridgeback-indoor-robot-platform/' },
    extraGeoms: { base_link: trim('', RIDGEBACK), front_left_wheel_link: wheel('fl', 1), front_right_wheel_link: wheel('fr', -1), rear_left_wheel_link: wheel('rl', -1), rear_right_wheel_link: wheel('rr', 1) },
    dropGeoms: 'mesh="mecanum"',
    ...PLATFORM, xacro: `${URDF}/r100/r100.urdf.xacro`, include: [`${URDF}/common.urdf.xacro`], call: '<xacro:r100/>',
    dirs: [`${MESHES}/r100`, `${URDF}/generic`, `${URDF}/r100`],
  },
  {
    slug: 'husky-a300', title: 'Clearpath Husky A300', vendor: 'Clearpath Robotics', category: 'mobile', base: 'mobile', gallery: false,
    tags: ['wheeled', 'ugv', 'outdoor'],
    description: 'Four-wheel outdoor vehicle from Clearpath Robotics that carries 100 kg on a flat top plate. It follows the Husky A200.',
    // With two batteries, as sold.
    mass: { kg: 78.5, centre: [-0.041, 0.003, 0.07], source: 'https://docs.clearpathrobotics.com/docs_robots/outdoor_robots/husky/a300/user_manual_husky' },
    maxFaces: { 'outdoor_left.stl': 30_000, 'outdoor_right.stl': 30_000, 'motor.stl': 10_000 },
    ...PLATFORM, xacro: `${URDF}/a300/a300.urdf.xacro`,
    include: ['common', 'a300/attachments/bumper', 'a300/attachments/top_plate'].map((f) => `${URDF}/${f}.urdf.xacro`),
    call: `<xacro:a300/>${['front', 'rear'].map((end) => `<xacro:bumper name="${end}_bumper" parent_link="${end}_bumper_mount"><origin/></xacro:bumper>`).join('')}<xacro:top_plate name="top_plate"><origin/></xacro:top_plate>`,
    dirs: [`${MESHES}/a300`, `${URDF}/generic`, `${URDF}/a300`],
  },
];

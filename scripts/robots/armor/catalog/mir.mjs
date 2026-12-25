// Mobile Industrial Robots, from DFKI's description of its robots.
import { trim } from './trim.mjs';

// What the model leaves off, placed as in the maker's photos: metres, front to +x, floor at z = 0.
const ENDS = [-1, 1], MIDDLE = -0.0045;
const LAMPS = ENDS.flatMap((x) => ENDS.flatMap((y) => [
  [x > 0 ? 'headlight' : 'taillight', 'box', [0.001, 0.018, 0.011], [MIDDLE + 0.3895 * x, 0.154 * y, 0.234]],
  [x > 0 ? 'headlight' : 'taillight', 'box', [0.018, 0.001, 0.011], [MIDDLE + 0.264 * x, 0.2795 * y, 0.234]],
]));
// In the gap at two corners; the model has the larger ones of the MiR100 there, which stick out through the top.
const SCANNERS = ENDS.map((k) => ['scanner', 'cylinder', [0.043, 0.0205], [MIDDLE + 0.315 * k, 0.205 * k, 0.194]]);
const HUB = [['hub', 'cylinder', [0.046, 0.0165], [0, 0, 0], [0.7071, 0.7071, 0, 0]]];

export default [
  {
    slug: 'mir250', title: 'MiR250', vendor: 'Mobile Industrial Robots', category: 'mobile', base: 'mobile', gallery: false,
    tags: ['wheeled', 'platform', 'indoor'],
    description: 'Low indoor transport robot from Mobile Industrial Robots that carries 250 kg. It turns on the spot on two driven wheels, with a caster at each corner.',
    mass: { kg: 97, source: 'https://www.hartfiel.com/wp-content/uploads/2024/04/MiR250-Specs.pdf' },
    dropGeoms: 'mesh="sick_lms-100',
    extraGeoms: { base_link: trim('', [...LAMPS, ...SCANNERS]), ...Object.fromEntries(['fl', 'fr', 'bl', 'br'].map((c) => [`${c}_caster_wheel_link`, trim(c, HUB)])) },
    maxFaces: { 'caster_wheel_base.stl': 6000 },
    repo: 'DFKI-NI/mir_robot', xacro: 'mir_description/urdf/mir.urdf.xacro', args: { mir_type: 'mir_250' },
    dirs: ['mir_description/urdf', 'mir_description/meshes'],
  },
];

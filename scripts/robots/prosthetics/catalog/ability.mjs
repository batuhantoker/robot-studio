// PSYONIC's Ability Hand: six motors, every finger's second joint following its first through a four-bar.

// PSYONIC's four-bar fit from ah_simulators/ah_mujoco.py: pip = 1.05851325 · mcp + 0.72349796.
const ABH_PIP = { scale: 1.05851325, offset: 0.72349796 };
const abhFinger = (f, label, home) => ({
  name: f, label, range: [0, 1.74], home,
  joints: [{ joint: `${f}_mcp` }, { joint: `${f}_pip`, ...ABH_PIP }],
});

// PSYONIC's grip names; the motor values are our estimates of each posture, checked free of self-contact.
const ABH_GRIPS = [
  { name: 'open', label: 'Open', motors: { thumb_rotator: -0.3, thumb_flexor: 0, index: 0, middle: 0, ring: 0, pinky: 0 } },
  { name: 'power', label: 'Power', motors: { thumb_rotator: -1.75, thumb_flexor: 0.45, index: 1.2, middle: 1.2, ring: 1.2, pinky: 1.2 } },
  { name: 'key', label: 'Key', motors: { thumb_rotator: -0.05, thumb_flexor: 0.55, index: 1.45, middle: 1.5, ring: 1.55, pinky: 1.6 } },
  { name: 'pinch', label: 'Pinch', motors: { thumb_rotator: -1.15, thumb_flexor: 0.6, index: 0.95, middle: 1.5, ring: 1.6, pinky: 1.65 } },
  { name: 'chuck', label: 'Chuck', motors: { thumb_rotator: -1.25, thumb_flexor: 0.55, index: 0.85, middle: 0.95, ring: 1.5, pinky: 1.55 } },
  { name: 'point', label: 'Point', motors: { thumb_rotator: -1.0, thumb_flexor: 0.9, index: 0, middle: 1.55, ring: 1.6, pinky: 1.65 } },
  { name: 'hook', label: 'Hook', motors: { thumb_rotator: 0, thumb_flexor: 0, index: 1.1, middle: 1.1, ring: 1.1, pinky: 1.1 } },
];

export function abilityHand(side) {
  const mirror = side === 'left' ? -1 : 1;
  const tip = (body, pos) => ({ body, pos });
  return {
    id: `psyonic_ability_hand_${side}`,
    repo: 'psyonicinc/ability-hand-api',
    dir: 'python/ah_simulators/mujoco_xml',
    src: `hands/abh_${side}_large.xml`,
    xml: `ability_hand_${side}.xml`,
    // Turned about the wrist so the palm faces the studio's default camera.
    mount: { body: 'ability_hand', yaw: 3.14159 },
    title: `PSYONIC Ability Hand (${side})`,
    maker: 'PSYONIC',
    spdx: 'MIT',
    description:
      'Myoelectric prosthetic hand: six motors drive ten joints, each finger curling through a four-bar linkage, ' +
      'with a powered thumb rotator and pressure sensors in every fingertip.',
    tags: ['prosthesis', 'myoelectric', 'multi-articulating', side],
    // Fingertips are the distal mesh points farthest from each joint axis.
    chains: [
      { name: 'index', joints: ['index_mcp', 'index_pip'], tip: tip('index_int_dist', [0.04, -0.022, 0]) },
      { name: 'thumb', joints: ['thumb_cmc', 'thumb_mcp'], tip: tip('thumb_mcp', [0.066, 0.022, 0.004 * mirror]) },
      { name: 'middle', joints: ['middle_mcp', 'middle_pip'], tip: tip('middle_int_dist', [0.04, -0.022, 0]) },
      { name: 'ring', joints: ['ring_mcp', 'ring_pip'], tip: tip('ring_int_dist', [0.04, -0.022, 0]) },
      { name: 'pinky', joints: ['pinky_mcp', 'pinky_pip'], tip: tip('pinky_int_dist', [0.035, -0.019, 0]) },
    ],
    prosthesis: {
      side,
      control: 'myoelectric',
      motors: [
        { name: 'thumb_rotator', label: 'Thumb rotation', range: [-2.09, 0], home: -0.6, joints: [{ joint: 'thumb_cmc' }] },
        { name: 'thumb_flexor', label: 'Thumb', range: [0, 1.91], home: 0.2, joints: [{ joint: 'thumb_mcp' }] },
        abhFinger('index', 'Index', 0.15),
        abhFinger('middle', 'Middle', 0.2),
        abhFinger('ring', 'Ring', 0.25),
        abhFinger('pinky', 'Pinky', 0.3),
      ],
      grips: ABH_GRIPS,
    },
  };
}

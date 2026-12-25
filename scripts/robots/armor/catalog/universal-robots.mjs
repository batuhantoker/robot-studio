// ARMOR gallery robots (universal-robots), resolved to their upstream repositories.
// At zero a UR lies stretched out flat; this is Menagerie's UR5e home.
const UR_READY = { shoulder_pan_joint: -Math.PI / 2, shoulder_lift_joint: -Math.PI / 2, elbow_joint: Math.PI / 2, wrist_1_joint: -Math.PI / 2, wrist_2_joint: -Math.PI / 2 };

export default [
  {
    slug: 'ur-series', title: 'Universal Robots UR15', vendor: 'Universal Robots', category: 'arm',
    home: UR_READY,
    base: 'fixed', tags: ['cobot', '6-axis'],
    description: 'Six-axis Universal Robots cobot with a 15 kg payload, from the official ROS 2 description.',
    repo: 'UniversalRobots/Universal_Robots_ROS2_Description', xacro: 'urdf/ur.urdf.xacro',
    args: { ur_type: 'ur15', name: 'ur15' },
    dirs: ['config/ur15', 'meshes/ur15/collision', 'meshes/ur15/visual', 'urdf'],
    licenseNote: 'meshes under Universal Robots’ own terms, which let them go to the public only in a download package that includes a copy of the terms (1.4)',
  },
  {
    slug: 'ur5e', title: 'Universal Robots UR5e (ROS 2 description)', vendor: 'Universal Robots',
    home: UR_READY,
    category: 'arm', base: 'fixed', tags: ['cobot', '6-axis'],
    description: 'Six-axis Universal Robots e-Series cobot with a 5 kg payload, from the official ROS 2 description.',
    repo: 'UniversalRobots/Universal_Robots_ROS2_Description', xacro: 'urdf/ur.urdf.xacro',
    args: { ur_type: 'ur5e', name: 'ur5e' },
    dirs: ['config/ur5e', 'meshes/ur5e/collision', 'meshes/ur5e/visual', 'urdf'],
  },
  {
    slug: 'ur10e', title: 'Universal Robots UR10e', vendor: 'Universal Robots', category: 'arm', gallery: false,
    home: UR_READY,
    base: 'fixed', tags: ['cobot', '6-axis', 'long-reach'],
    description: 'Six-axis Universal Robots e-Series cobot with a 12.5 kg payload and 1.3 m reach, from the official ROS 2 description.',
    repo: 'UniversalRobots/Universal_Robots_ROS2_Description', xacro: 'urdf/ur.urdf.xacro',
    args: { ur_type: 'ur10e', name: 'ur10e' },
    dirs: ['config/ur10e', 'meshes/ur10e/collision', 'meshes/ur10e/visual', 'urdf'],
    mass: { kg: 33.3, source: 'https://www.universal-robots.com/manuals/EN/DataSheets/UR10e_techsheet_pdf_online/UR10e_techsheet_en.pdf' },
  },
  {
    slug: 'ur16e', title: 'Universal Robots UR16e', vendor: 'Universal Robots', category: 'arm', gallery: false,
    home: UR_READY,
    base: 'fixed', tags: ['cobot', '6-axis'],
    description: 'Six-axis Universal Robots e-Series cobot with a 16 kg payload and 0.9 m reach, from the official ROS 2 description.',
    repo: 'UniversalRobots/Universal_Robots_ROS2_Description', xacro: 'urdf/ur.urdf.xacro',
    args: { ur_type: 'ur16e', name: 'ur16e' },
    // Its joints are the UR10e's.
    dirs: ['config/ur16e', 'meshes/ur10e/collision', 'meshes/ur10e/visual', 'meshes/ur16e/collision', 'meshes/ur16e/visual', 'urdf'],
    mass: { kg: 33.1, source: 'https://www.universal-robots.com/manuals/EN/DataSheets/UR16e_techsheet_pdf_online/UR16e_techsheet_en.pdf' },
  },
];

// ARMOR gallery robots (arms-misc), resolved to their upstream repositories.
export default [
  {
    slug: 'agilex-piper', title: 'AgileX PiPER', vendor: 'AgileX Robotics', category: 'arm', base: 'fixed',
    tags: ['lightweight', '6-axis', 'gripper'],
    description: 'Lightweight six-axis desktop arm from AgileX fitted with a two-finger parallel gripper.',
    repo: 'agilexrobotics/piper_ros', urdf: 'src/piper_description/urdf/piper_description.urdf',
    dirs: ['src/piper_description/meshes', 'src/piper_description/urdf'],
  },
  {
    slug: 'dobot-cr5', title: 'Dobot CR5', vendor: 'Dobot', category: 'arm', base: 'fixed',
    tags: ['cobot', '6-axis'],
    description: 'Six-axis collaborative arm from Dobot with a 5 kg payload.',
    mass: { kg: 25, source: 'https://static.rapidonline.com/pdf/70-0473_v1.pdf' },
    repo: 'Dobot-Arm/TCP-IP-ROS-6AXis', urdf: 'dobot_description/urdf/cr5_robot.urdf',
    dirs: ['dobot_description/meshes/cr5', 'dobot_description/urdf'],
  },
  {
    slug: 'doosan-m1013', title: 'Doosan Robotics M1013', vendor: 'Doosan Robotics', category: 'arm',
    base: 'fixed', tags: ['cobot', '6-axis'],
    description: 'Six-axis torque-sensing cobot from Doosan with a 10 kg payload and 1.3 m reach.',
    repo: 'doosanrobotics/doosan-robot2', urdf: 'dsr_description2/urdf/m1013.urdf',
    dirs: ['dsr_description2/meshes/m1013_collision', 'dsr_description2/meshes/m1013_white', 'dsr_description2/urdf'],
  },
  {
    slug: 'franka', title: 'Franka Research 3', vendor: 'Franka Robotics', category: 'arm', base: 'fixed',
    tags: ['cobot', '7-axis', 'gripper'],
    description: 'Seven-axis torque-controlled research arm from Franka Robotics fitted with the Franka Hand.',
    // 17.8 kg of arm and the hand's 0.73 kg: https://franka.de/hubfs/Product%20Manual%20Franka%20Hand_R50010_1.2_EN.pdf
    mass: { kg: 18.53, source: 'https://franka.de/hubfs/Datasheet%20Franka%20Research%203_R02212_1.3_EN.pdf' },
    repo: 'frankarobotics/franka_ros', xacro: 'franka_description/robots/fr3/fr3.urdf.xacro',
    args: { hand: 'true' },
    dirs: ['franka_description/meshes/collision', 'franka_description/meshes/visual', 'franka_description/robots/common', 'franka_description/robots/fr3'],
    // The coarse capsules round every link reach 9 cm past the mounting face.
    dropGeoms: 'size="0\\.0[5-9]',
  },
  {
    slug: 'kinova-gen3', title: 'Kinova Gen3', vendor: 'Kinova Robotics', category: 'arm', base: 'fixed',
    tags: ['cobot', '7-axis'],
    description: 'Seven-axis lightweight research arm from Kinova with torque sensing in every joint, shown without a gripper.',
    repo: 'Kinovarobotics/ros2_kortex', xacro: 'kortex_description/robots/gen3.xacro', args: { dof: '7' },
    dirs: ['kortex_description/arms/gen3/7dof/meshes', 'kortex_description/arms/gen3/7dof/urdf', 'kortex_description/config', 'kortex_description/robots'],
  },
  {
    slug: 'motoman-mh5', title: 'Yaskawa Motoman MH5', vendor: 'Yaskawa Motoman', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis', 'compact'],
    description: 'Compact six-axis Yaskawa Motoman handling arm with a 5 kg payload.',
    mass: { kg: 27, source: 'https://assets.robots.com/robots/Motoman/Handling/Motoman_MH5_Datasheet.pdf' },
    repo: 'yaskawa-global/motoman_ros2_support_packages', xacro: 'motoman_mh5_support/urdf/mh5.xacro',
    dirs: ['motoman_mh5_support/meshes/mh5/collision', 'motoman_mh5_support/meshes/mh5/visual', 'motoman_mh5_support/urdf', 'motoman_resources/urdf'],
    licenseNote: 'README badges for both Apache-2.0 and BSD-3-Clause',
  },
  {
    slug: 'mr3-mini', title: 'Modena Robotics MR-3 Mini', vendor: 'Modena Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', 'palletizing', 'parallelogram'],
    description: 'Small four-axis palletizing arm whose parallelogram linkage keeps the tool level.',
    // The weight of the MR-3: nobody states the Mini's own.
    mass: { kg: 4.3, source: 'https://www.modena-robotics.com/mr-3-robot' },
    repo: 'modena-robotics/mr3_mini_description', urdf: 'urdf/mr3_mini.urdf',
    dirs: ['meshes', 'urdf'],
  },
  {
    slug: 'openarm', title: 'Enactic OpenArm v2.0', vendor: 'Enactic', category: 'arm', base: 'fixed',
    tags: ['dual-arm', '7-axis', 'open-source', 'gripper'],
    description: 'Open-source bimanual platform with two backdrivable seven-axis arms and pinch grippers.',
    repo: 'enactic/openarm_description', urdf: 'assets/robot/openarm_v2.0/urdf/example/v2.urdf',
    dirs: ['assets/end_effector/pinch_gripper/meshes/collision', 'assets/end_effector/pinch_gripper/meshes/visual', 'assets/robot/openarm_v2.0/meshes/arm/collision', 'assets/robot/openarm_v2.0/meshes/arm/visual', 'assets/robot/openarm_v2.0/meshes/body/collision', 'assets/robot/openarm_v2.0/meshes/body/visual', 'assets/robot/openarm_v2.0/urdf/example'],
  },
  {
    slug: 'staubli-rx160', title: 'Staubli RX160', vendor: 'Stäubli', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis'],
    description: 'Six-axis Staubli industrial arm with an enclosed design for handling and welding.',
    mass: { kg: 248, source: 'https://p7f.vogel.de/wcms/5e/4e/5e4e51bb88364/-product-range-2019.pdf' },
    repo: 'ros-industrial/staubli', urdf: 'staubli_rx160_support/urdf/rx160.urdf',
    dirs: ['staubli_rx160_support/meshes/rx160/collision', 'staubli_rx160_support/meshes/rx160/visual', 'staubli_rx160_support/urdf'],
  },
  {
    slug: 'techman-tm5-900', title: 'Techman TM5-900', vendor: 'Techman Robot', category: 'arm', base: 'fixed',
    tags: ['cobot', '6-axis', 'vision'],
    description: 'Six-axis Techman cobot with a built-in wrist camera and 900 mm reach.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 22.6, centresByVolume: true, source: 'https://assets.omron.com/m/51e5aefd34c8f75e/original/TM-Series-Collaborative-Robot-Datasheet.pdf' },
    repo: 'TechmanRobotInc/tmr_ros2', urdf: 'tm_description/urdf/tm5-900-nominal.urdf',
    dirs: ['tm_description/meshes/tm5-900/collision', 'tm_description/meshes/tm5-900/visual', 'tm_description/urdf'],
  },
];

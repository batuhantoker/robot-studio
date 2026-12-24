// ARMOR gallery robots (kawasaki), resolved to their upstream repositories.
const RS_SHEET = 'https://kawasakirobotics.com/uploads/sites/2/2022/01/RS_EN_no.2641.pdf';

export default [
  {
    slug: 'kawasaki-bx300l', title: 'Kawasaki BX300L', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis', 'heavy-payload'],
    description: 'Large six-axis Kawasaki arm for spot welding and handling with a 300 kg class payload.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 1460, centresByVolume: true, source: 'https://kawasakirobotics.com/uploads/sites/2/2022/01/BX300L-B_E-J.pdf' },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'bx', robot_name: 'bx300l-b001' },
    dirs: ['khi_description/config/bx/bx300l-b001', 'khi_description/config/update_rate', 'khi_description/meshes/bx/bx300l-b001', 'khi_description/urdf'],
    // These hulls touch where the meshes clear.
    exclude: [['link2', 'parallel_arm1']],
  },
  {
    slug: 'kawasaki-bxp135x', title: 'Kawasaki BXP135X', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis', 'heavy-payload'],
    description: 'Six-axis Kawasaki BXP-series spot-welding arm with a 135 kg class payload.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 880, centresByVolume: true, source: 'https://kawasakirobotics.com/uploads/sites/2/2022/01/specifications_robots_large-payload-robots_bxp_bxp135x_en_01_2021.pdf' },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'bxp', robot_name: 'bxp135x-a001' },
    dirs: ['khi_description/config/bxp/bxp135x-a001', 'khi_description/config/update_rate', 'khi_description/meshes/bxp/bxp135x-a001', 'khi_description/urdf'],
  },
  {
    slug: 'kawasaki-bxp210l', title: 'Kawasaki BXP210L', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis', 'heavy-payload'],
    description: 'Long-reach six-axis Kawasaki BXP-series arm with a 210 kg class payload.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 870, centresByVolume: true, source: 'https://kawasakirobotics.com/uploads/sites/2/2022/01/BXP210L-A-E.pdf' },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'bxp', robot_name: 'bxp210l-a001' },
    dirs: ['khi_description/config/bxp/bxp210l-a001', 'khi_description/config/update_rate', 'khi_description/meshes/bxp/bxp210l-a001', 'khi_description/urdf'],
  },
  {
    slug: 'kawasaki-duaro2', title: 'Kawasaki duAro2', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['cobot', 'dual-arm', 'scara'],
    description: 'Dual-arm SCARA-style collaborative robot from Kawasaki mounted on a wheeled cart.',
    // `base_link` repeats the whole stand's weight, which `cart` already has.
    mass: { kg: 220, source: 'https://kawasakirobotics.com/uploads/sites/2/2022/01/duAro_EN_240527.pdf', links: { base_link: 0 } },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'wd', robot_name: 'wd003h-f502' },
    dirs: ['khi_description/config/update_rate', 'khi_description/config/wd/wd003h-f502', 'khi_description/meshes/wd/wd003h-f502', 'khi_description/urdf'],
  },
  {
    slug: 'kawasaki-rs007l', title: 'Kawasaki RS007L', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Six-axis Kawasaki RS-series arm with a 7 kg payload and long reach.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 36, centresByVolume: true, source: RS_SHEET },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'rs', robot_name: 'rs007l-b001' },
    dirs: ['khi_description/config/rs/rs007l-b001', 'khi_description/config/update_rate', 'khi_description/meshes/rs/rs007l-b001', 'khi_description/urdf'],
  },
  {
    slug: 'kawasaki-rs013n', title: 'Kawasaki RS013N', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Six-axis Kawasaki RS-series arm with a 13 kg payload.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 170, centresByVolume: true, source: RS_SHEET },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'rs', robot_name: 'rs013n-a001' },
    dirs: ['khi_description/config/rs/rs013n-a001', 'khi_description/config/update_rate', 'khi_description/meshes/rs/rs013n-a001', 'khi_description/urdf'],
  },
  {
    slug: 'kawasaki-rs015x', title: 'Kawasaki RS015X', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Six-axis Kawasaki RS-series arm with a 15 kg payload and extended reach.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 545, centresByVolume: true, source: RS_SHEET },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'rs', robot_name: 'rs015x-a001' },
    dirs: ['khi_description/config/rs/rs015x-a001', 'khi_description/config/update_rate', 'khi_description/meshes/rs/rs015x-a001', 'khi_description/urdf'],
  },
  {
    slug: 'kawasaki-rs025n', title: 'Kawasaki RS025N', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Six-axis Kawasaki RS-series arm with a 25 kg payload.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 270, centresByVolume: true, source: RS_SHEET },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'rs', robot_name: 'rs025n-a001' },
    dirs: ['khi_description/config/rs/rs025n-a001', 'khi_description/config/update_rate', 'khi_description/meshes/rs/rs025n-a001', 'khi_description/urdf'],
  },
  {
    slug: 'kawasaki-rs080n', title: 'Kawasaki RS080N', vendor: 'Kawasaki Robotics', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis', 'heavy-payload'],
    description: 'Six-axis Kawasaki RS-series arm with an 80 kg payload.',
    // The URDF puts every centre of mass at the joint.
    mass: { kg: 555, centresByVolume: true, source: RS_SHEET },
    repo: 'Kawasaki-Robotics/khi_ros2', xacro: 'khi_description/urdf/khi.urdf.xacro',
    args: { robot_series: 'rs', robot_name: 'rs080n-a001' },
    dirs: ['khi_description/config/rs/rs080n-a001', 'khi_description/config/update_rate', 'khi_description/meshes/rs/rs080n-a001', 'khi_description/urdf'],
  },
];

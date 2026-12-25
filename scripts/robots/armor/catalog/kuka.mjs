// ARMOR gallery robots (kuka), resolved to their upstream repositories.
export default [
  {
    slug: 'kuka-kr16', title: 'KUKA KR 16-2', vendor: 'KUKA', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis'],
    description: 'Six-axis KUKA arm with a 16 kg payload for arc welding and handling.',
    // The URDF says 2 kg for every link.
    mass: { kg: 235, byVolume: true, source: 'https://www.roblab.ka.fu.tuke.sk/960-kuka-kr-16-2-robot-adatlap.pdf' },
    repo: 'ros-industrial/kuka_experimental', urdf: 'kuka_kr16_support/urdf/kr16_2.urdf',
    dirs: ['kuka_kr16_support/meshes/kr16_2/collision', 'kuka_kr16_support/meshes/kr16_2/visual', 'kuka_kr16_support/urdf'],
  },
  {
    slug: 'kuka-kr3', title: 'KUKA KR 3 R540', vendor: 'KUKA', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis', 'compact'],
    description: 'Compact six-axis KUKA arm with a 3 kg payload and 540 mm reach.',
    mass: { kg: 26.5, source: 'https://prostech.vn/wp-content/uploads/2021/10/Kuka-KR-3-AGILUS.pdf' },
    repo: 'ros-industrial/kuka_experimental', xacro: 'kuka_kr3_support/urdf/kr3r540.xacro',
    dirs: ['kuka_kr3_support/meshes/kr3r540/collision', 'kuka_kr3_support/meshes/kr3r540/visual', 'kuka_kr3_support/urdf', 'kuka_resources/urdf'],
  },
  {
    slug: 'kuka-kr6', title: 'KUKA KR 6 R900 sixx', vendor: 'KUKA', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis', 'compact'],
    description: 'Small six-axis KUKA AGILUS arm with a 6 kg payload and 900 mm reach.',
    mass: { kg: 52, source: 'https://cdn.machineseeker.com/data/listing/doc/81/12/21753743-04.pdf' },
    repo: 'ros-industrial/kuka_experimental', xacro: 'kuka_kr6_support/urdf/kr6r900sixx.xacro',
    dirs: ['kuka_kr6_support/meshes/kr6_agilus/collision', 'kuka_kr6_support/meshes/kr6_agilus/visual', 'kuka_kr6_support/meshes/kr6r900sixx/collision', 'kuka_kr6_support/meshes/kr6r900sixx/visual', 'kuka_kr6_support/urdf', 'kuka_resources/urdf'],
  },
  {
    slug: 'kuka-kr8-arc', title: 'KUKA KR 8 R1440-2 arc HW', vendor: 'KUKA', category: 'arm', gallery: false, base: 'fixed',
    tags: ['industrial', '6-axis', 'welding', 'hollow-wrist'],
    description: 'Six-axis KUKA arm for arc welding with an 8 kg payload and 1.4 m reach. The torch cable runs through its hollow wrist.',
    home: { joint_2: -Math.PI / 2, joint_3: Math.PI / 2, joint_5: Math.PI / 2 },
    // The hull fills the fork the hollow wrist turns in; the meshes stay 14 mm apart.
    exclude: [['link_4', 'link_6']],
    // A dealer's copy of KUKA's data sheet 0000-355-820.
    mass: { kg: 167, source: 'https://k2tool.ru/downloads/713-broshjura-promyshlennogo-robota-kuka-kr-cybertech-nano-kr-8-r1440-2-arc-hw' },
    repo: 'kroshu/kuka_robot_descriptions', xacro: 'kuka_cybertech_support/urdf/kr8_r1440_2_arc_hw.urdf.xacro',
    dirs: ['kuka_cybertech_support/meshes/kr8_r1440_2_arc_hw/collision', 'kuka_cybertech_support/meshes/kr8_r1440_2_arc_hw/visual', 'kuka_cybertech_support/urdf'],
  },
];

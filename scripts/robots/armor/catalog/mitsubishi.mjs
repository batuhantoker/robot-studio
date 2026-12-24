// ARMOR gallery robots (mitsubishi), resolved to their upstream repositories.
const RV_FR_MANUAL = 'https://eu-assets.contentstack.com/v3/assets/blt5412ff9af9aef77f/blta5c4b84935903df0/6655c8fff1f6e215c6cbec05/bfp-a3470y.pdf';
// The hulls of upper arm and forearm touch where the meshes clear.
const foldable = (model) => [[`${model}_upper_arm`, `${model}_forearm`]];

export default [
  {
    slug: 'mitsubishi-rh6crh6020', title: 'Mitsubishi RH-6CRH6020', vendor: 'Mitsubishi Electric',
    category: 'arm', base: 'fixed', tags: ['industrial', 'scara', '4-axis'],
    description: 'Four-axis Mitsubishi Electric SCARA with a 6 kg payload and 600 mm reach.',
    mass: { kg: 17, source: 'https://www.mitsubishielectric.com/fa/id_en/products/rbt/robot/pmerit/horizontal/crhseries/index.html' },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver',
    urdf: 'melfa_description/urdf/rh6crh6020/rh6crh6020.urdf',
    dirs: ['melfa_description/meshes/rh6crh6020', 'melfa_description/urdf/rh6crh6020'],
  },
  {
    slug: 'mitsubishi-rh6frh5520', title: 'Mitsubishi RH-6FRH5520', vendor: 'Mitsubishi Electric',
    category: 'arm', base: 'fixed', tags: ['industrial', 'scara', '4-axis'],
    description: 'Four-axis Mitsubishi Electric FR-series SCARA with a 6 kg payload and 550 mm reach.',
    mass: { kg: 37, source: 'https://eu-assets.contentstack.com/v3/assets/blt5412ff9af9aef77f/bltf2e83af069f9e12a/671f580a29bb8828d16ac4e1/bfp-a3468z.pdf' },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver',
    urdf: 'melfa_description/urdf/rh6frh5520/rh6frh5520.urdf',
    dirs: ['melfa_description/meshes/rh6frh5520', 'melfa_description/urdf/rh6frh5520'],
  },
  {
    slug: 'mitsubishi-rv13frl', title: 'Mitsubishi RV-13FRL', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Long-arm six-axis Mitsubishi Electric FR-series arm with a 13 kg payload.',
    mass: { kg: 130, source: RV_FR_MANUAL },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv13frl/rv13frl.urdf',
    dirs: ['melfa_description/meshes/rv13frl', 'melfa_description/urdf/rv13frl'],
  },
  {
    slug: 'mitsubishi-rv2fr', title: 'Mitsubishi RV-2FR', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis', 'compact'],
    description: 'Compact six-axis Mitsubishi Electric FR-series arm with a 2 kg payload.',
    mass: { kg: 19, source: RV_FR_MANUAL },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv2fr/rv2fr.urdf',
    dirs: ['melfa_description/meshes/rv2fr', 'melfa_description/urdf/rv2fr'],
  },
  {
    slug: 'mitsubishi-rv4fr', title: 'Mitsubishi RV-4FR', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Six-axis Mitsubishi Electric FR-series arm with a 4 kg payload.',
    mass: { kg: 39, source: RV_FR_MANUAL },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv4fr/rv4fr.urdf',
    dirs: ['melfa_description/meshes/rv4fr', 'melfa_description/urdf/rv4fr'], exclude: foldable('rv4fr'),
  },
  {
    slug: 'mitsubishi-rv4frl', title: 'Mitsubishi RV-4FRL', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Long-arm six-axis Mitsubishi Electric FR-series arm with a 4 kg payload.',
    mass: { kg: 41, source: RV_FR_MANUAL },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv4frl/rv4frl.urdf',
    dirs: ['melfa_description/meshes/rv4frl', 'melfa_description/urdf/rv4frl'], exclude: foldable('rv4frl'),
  },
  {
    slug: 'mitsubishi-rv5as', title: 'Mitsubishi RV-5AS', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['cobot', '6-axis'],
    description: 'Six-axis collaborative arm from Mitsubishi Electric MELFA ASSISTA line with a 5 kg payload.',
    mass: { kg: 32, source: 'https://www.mitsubishielectric.com.au/wp-content/uploads/2022/03/Flyer-COBOT-Robots-RV-5AS-D-2021-07.pdf' },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv5as/rv5as.urdf',
    dirs: ['melfa_description/meshes/rv5as', 'melfa_description/urdf/rv5as'],
  },
  {
    slug: 'mitsubishi-rv7frl', title: 'Mitsubishi RV-7FRL', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Long-arm six-axis Mitsubishi Electric FR-series arm with a 7 kg payload.',
    mass: { kg: 67, source: RV_FR_MANUAL },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv7frl/rv7frl.urdf',
    dirs: ['melfa_description/meshes/rv7frl', 'melfa_description/urdf/rv7frl'], exclude: foldable('rv7frl'),
  },
  {
    slug: 'mitsubishi-rv80fr', title: 'Mitsubishi RV-80FR', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis', 'heavy-payload'],
    description: 'Large six-axis Mitsubishi Electric FR-series arm with an 80 kg payload.',
    mass: { kg: 560, source: 'https://www.mitsubishielectric.com/fa/document/technews/robot/bfp-a6079-0344e/bfp-a6079-0344e.pdf' },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv80fr/rv80fr.urdf',
    dirs: ['melfa_description/meshes/rv355080fr', 'melfa_description/urdf/rv80fr'],
  },
  {
    slug: 'mitsubishi-rv8crl', title: 'Mitsubishi RV-8CRL', vendor: 'Mitsubishi Electric', category: 'arm',
    base: 'fixed', tags: ['industrial', '6-axis'],
    description: 'Six-axis Mitsubishi Electric CR-series arm with an 8 kg payload.',
    mass: { kg: 41, source: 'https://eu-assets.contentstack.com/v3/assets/blt5412ff9af9aef77f/blt3b66382d62354a4f/RV-8CRL_Standard_Specifications_Manual.pdf' },
    repo: 'Mitsubishi-Electric-Asia/melfa_ros2_driver', urdf: 'melfa_description/urdf/rv8crl/rv8crl.urdf',
    dirs: ['melfa_description/meshes/rv8crl', 'melfa_description/urdf/rv8crl'],
  },
];

// ARMOR gallery robots (fanuc), resolved to their upstream repositories.
export default [
  {
    slug: 'fanuc-crx10ia', title: 'FANUC CRX-10iA', vendor: 'FANUC', category: 'arm', base: 'fixed',
    tags: ['cobot', '6-axis'],
    description: 'Six-axis collaborative arm from FANUC\'s CRX line with a 10 kg payload.',
    repo: 'FANUC-CORPORATION/fanuc_description', xacro: 'fanuc_crx_description/robot/crx10ia.urdf.xacro',
    dirs: ['fanuc_crx_description/meshes/crx10ia/collision', 'fanuc_crx_description/meshes/crx10ia/visual', 'fanuc_crx_description/robot', 'fanuc_crx_description/urdf'],
  },
  {
    slug: 'fanuc-crx20ia-l', title: 'FANUC CRX-20iA/L', vendor: 'FANUC', category: 'arm', gallery: false, base: 'fixed',
    // FANUC's example has it on a 0.75 m stand that isn't modelled.
    home: { J5: -Math.PI / 2 }, stand: 0.75,
    tags: ['cobot', '6-axis', 'long-reach', 'palletizing'],
    description: 'Six-axis FANUC cobot with a 20 kg payload and 1.4 m reach, for palletizing and machine tending.',
    mass: { kg: 41, source: 'https://www.fanucamerica.com/uploads/files/data-sheets/CRX-20iA-L-Datasheet.pdf' },
    repo: 'FANUC-CORPORATION/fanuc_description', xacro: 'fanuc_crx_description/robot/crx20ia_l.urdf.xacro',
    dirs: ['fanuc_crx_description/meshes/crx20ia_l/collision', 'fanuc_crx_description/meshes/crx20ia_l/visual', 'fanuc_crx_description/robot', 'fanuc_crx_description/urdf'],
  },
  {
    slug: 'fanuc-crx30ia', title: 'FANUC CRX-30iA', vendor: 'FANUC', category: 'arm', gallery: false, base: 'fixed',
    home: { J5: -Math.PI / 2 }, stand: 0.75,
    tags: ['cobot', '6-axis', 'long-reach', 'palletizing'],
    description: 'Six-axis FANUC cobot with a 30 kg payload and 1.9 m reach, for palletizing and machine tending.',
    mass: { kg: 135, source: 'https://www.fanucamerica.com/uploads/files/data-sheets/crx-30ia-datasheet.pdf' },
    repo: 'FANUC-CORPORATION/fanuc_description', xacro: 'fanuc_crx_description/robot/crx30ia.urdf.xacro',
    dirs: ['fanuc_crx_description/meshes/crx30ia/collision', 'fanuc_crx_description/meshes/crx30ia/visual', 'fanuc_crx_description/robot', 'fanuc_crx_description/urdf'],
  },
  {
    slug: 'fanuc-lrmate-200ib', title: 'FANUC LR Mate 200iB', vendor: 'FANUC', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis', 'compact'],
    description: 'Earlier-generation compact six-axis FANUC arm for light assembly and handling.',
    mass: { kg: 45, source: 'https://assets.robots.com/robots/Fanuc/LR-Mate/FANUC_LR_Mate_200iB_Datasheet.pdf' },
    repo: 'ros-industrial/fanuc', xacro: 'fanuc_lrmate200ib_support/urdf/lrmate200ib.xacro',
    dirs: ['fanuc_lrmate200ib_support/meshes/lrmate200ib/collision', 'fanuc_lrmate200ib_support/meshes/lrmate200ib/visual', 'fanuc_lrmate200ib_support/urdf', 'fanuc_resources/urdf'],
    // The forearm's simplified cover fills the space the flange turns in.
    exclude: [['link_4', 'link_6']],
  },
  {
    slug: 'fanuc-lrmate-200id', title: 'FANUC LR Mate 200iD', vendor: 'FANUC', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis', 'compact'],
    description: 'Compact six-axis FANUC tabletop-class arm for light handling and machine tending.',
    repo: 'FANUC-CORPORATION/fanuc_description', xacro: 'fanuc_lrmate_description/robot/lrmate200id.urdf.xacro',
    dirs: ['fanuc_lrmate_description/meshes/lrmate200id/collision', 'fanuc_lrmate_description/meshes/lrmate200id/visual', 'fanuc_lrmate_description/robot', 'fanuc_lrmate_description/urdf'],
  },
  {
    slug: 'fanuc-m20id-12', title: 'FANUC M-20iD/12L', vendor: 'FANUC', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis', 'long-reach'],
    description: 'Long-reach six-axis FANUC handling arm with a 12 kg payload and a hollow wrist.',
    repo: 'FANUC-CORPORATION/fanuc_description', xacro: 'fanuc_m20_description/robot/m20_12_23d.urdf.xacro',
    dirs: ['fanuc_m20_description/meshes/m20_12_23d/collision', 'fanuc_m20_description/meshes/m20_12_23d/visual', 'fanuc_m20_description/robot', 'fanuc_m20_description/urdf'],
  },
  {
    slug: 'fanuc-p350ia', title: 'FANUC P-350iA/45', vendor: 'FANUC', category: 'arm', gallery: false, base: 'fixed',
    home: { J5: -Math.PI / 2 },
    tags: ['industrial', '6-axis', 'long-reach', 'painting'],
    description: 'Six-axis FANUC painting arm with a 45 kg payload and 2.6 m reach, built for booths with flammable vapour.',
    // FANUC's left hand has the same meshes; only J1, J4 and J6 count the other way.
    repo: 'FANUC-CORPORATION/fanuc_description', xacro: 'fanuc_paint_description/robot/p350ia_45_rh.urdf.xacro',
    dirs: ['fanuc_paint_description/meshes/p350ia_45_rh/collision', 'fanuc_paint_description/meshes/p350ia_45_rh/visual', 'fanuc_paint_description/robot', 'fanuc_paint_description/urdf'],
  },
  {
    slug: 'fanuc-r2000ic-165f', title: 'FANUC R-2000iC/165F', vendor: 'FANUC', category: 'arm', base: 'fixed',
    tags: ['industrial', '6-axis', 'heavy-payload'],
    description: 'Heavy six-axis FANUC arm with a 165 kg payload, common in spot welding lines.',
    repo: 'FANUC-CORPORATION/fanuc_description', xacro: 'fanuc_r2000_description/robot/r2000ic_165f.urdf.xacro',
    dirs: ['fanuc_r2000_description/meshes/r2000ic_165f/collision', 'fanuc_r2000_description/meshes/r2000ic_165f/visual', 'fanuc_r2000_description/robot', 'fanuc_r2000_description/urdf'],
  },
];

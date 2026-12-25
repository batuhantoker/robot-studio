/** Mobile bases, aircraft and hands. Colours are read from each maker's own images unless marked. */
import type { Coat, PaintScheme } from '../table';

const BLACK: Coat = { color: '#4a4a49', finish: 'anodized' };
const WHITE: Coat = { color: '#ededed', finish: 'plastic' };
const ALLOY: Coat = { color: '#c4c6c8', finish: 'aluminium' };
const TYRE: Coat = { color: '#4a4a49', finish: 'rubber' };

const SOFTHAND: PaintScheme = { body: { color: '#02a7ec', finish: 'plastic' } };
const QB: PaintScheme = {
  body: { color: '#6c6e70', finish: 'rubber' },
  parts: [{ name: /base_link$/, coat: ALLOY }, { name: /palm_link$/, coat: { color: '#52b9f1', finish: 'plastic' } }],
};

export const FIELD: Record<string, PaintScheme> = {
  // Estimate: a build photo, the airframe is bare foam.
  'armor-techpod': { body: WHITE, parts: [{ name: /propeller/, coat: BLACK }] },
  // Estimate: one photo, frame and motors only.
  'armor-hummingbird': { body: BLACK },
  // Bare electronics: a black board, with pale propellers.
  'armor-crazyflie': { body: BLACK, parts: [{ name: /_prop$/, coat: { color: '#d9dcdf', finish: 'plastic' } }] },
  'armor-husky': {
    body: { color: '#fec010', finish: 'paint' },
    parts: [{ name: /wheel/, coat: TYRE }, { name: /^(top_plate_link|user_rail_link|(front|rear)_bumper_link)$/, coat: BLACK }],
  },
  // Photos on robotnik.eu/products/mobile-robots/rb-robout, scanners included.
  'armor-rb-robout': {
    body: { color: '#33383e', finish: 'paint' },
    parts: [
      { name: /wheel/, coat: TYRE },
      { name: /laser/, coat: { color: '#fed100', finish: 'plastic' } },
      { name: /laser/, within: { box: [[-0.07, -0.07, 0.04], [0.07, 0.07, 0.2]] }, coat: { color: '#26282b', finish: 'plastic' } },
      { name: /^light_/, coat: { color: '#ffffff', finish: 'plastic' } },
      { name: /^stop_/, coat: { color: '#e5383b', finish: 'plastic' } },
      { name: /^(drawer|window)_/, coat: ALLOY },
    ],
  },
  // RAL 7011 in its maker's data sheet, the rest from photos on mobile-industrial-robots.com/products/robots/mir250.
  'armor-mir250': {
    body: { color: '#52595d', finish: 'plastic' },
    parts: [
      { name: /^hub|^caster_wheel_base$/, coat: { color: '#2b2d30', finish: 'plastic' } },
      { name: /caster_wheel_link$/, coat: { color: '#8a8c8e', finish: 'rubber' } },
      { name: /^(left|right)_wheel_link$/, coat: { color: '#3d3f8c', finish: 'rubber' } },
      { name: /^scanner/, coat: { color: '#17181a', finish: 'plastic' } },
      { name: /^headlight/, coat: { color: '#ffffff', finish: 'plastic' } },
      { name: /^taillight/, coat: { color: '#e5383b', finish: 'plastic' } },
      // The bumpers round the corners of its top, the plates over its sockets, and the windows of its two cameras.
      { name: /^mir_250_base$/, within: { surfaces: [[-0.41, -0.3, 0.272], [-0.22, 0.3, 0.299]] }, coat: { color: '#1f2123', finish: 'rubber' } },
      { name: /^mir_250_base$/, within: { surfaces: [[0.21, -0.3, 0.272], [0.4, 0.3, 0.299]] }, coat: { color: '#1f2123', finish: 'rubber' } },
      { name: /^mir_250_base$/, within: { surfaces: [[0.08, -0.18, 0.2965], [0.22, 0.18, 0.305]] }, coat: { color: '#1f2123', finish: 'plastic' } },
      { name: /^mir_250_base$/, within: { surfaces: [[0.335, 0.04, 0.075], [0.37, 0.09, 0.16]] }, coat: { color: '#17181a', finish: 'plastic' } },
      { name: /^mir_250_base$/, within: { surfaces: [[0.335, -0.09, 0.075], [0.37, -0.04, 0.16]] }, coat: { color: '#17181a', finish: 'plastic' } },
    ],
  },
  // Photos on clearpathrobotics.com/husky-a300-unmanned-ground-vehicle-robot.
  'armor-husky-a300': {
    body: { color: '#3b3d40', finish: 'plastic' },
    parts: [
      { name: /wheel/, coat: TYRE },
      { name: /^livery$/, coat: { color: '#ffd21c', finish: 'paint' } },
      { name: /^status_lights$/, coat: { color: '#ffffff', finish: 'plastic' } },
      // The stop button at either end: a red head on a yellow ring.
      { name: /^chassis$/, within: { box: [[0.4315, 0.11, 0.108], [0.448, 0.146, 0.143]] }, coat: { color: '#e5383b', finish: 'plastic' } },
      { name: /^chassis$/, within: { box: [[-0.448, 0.116, 0.084], [-0.4315, 0.152, 0.119]] }, coat: { color: '#e5383b', finish: 'plastic' } },
      { name: /^chassis$/, within: { box: [[0.4255, 0.11, 0.108], [0.4318, 0.146, 0.143]] }, coat: { color: '#ffd21c', finish: 'plastic' } },
      { name: /^chassis$/, within: { box: [[-0.4318, 0.116, 0.084], [-0.4255, 0.152, 0.119]] }, coat: { color: '#ffd21c', finish: 'plastic' } },
    ],
  },
  // Photos on docs.clearpathrobotics.com, in the manual of the Ridgeback.
  'armor-ridgeback': {
    body: { color: '#3b3d40', finish: 'plastic' },
    parts: [
      { name: /_side_cover_link$/, coat: { color: '#ffd21c', finish: 'paint' } },
      { name: /^(front_lights_link|button_)/, coat: { color: '#ffffff', finish: 'plastic' } },
      { name: /^(rear_lights_link|stop_)/, coat: { color: '#e5383b', finish: 'plastic' } },
      { name: /^roller_/, coat: TYRE },
      { name: /^hub_/, coat: ALLOY },
      { name: /^(scanner|hole|collar)_/, coat: { color: '#17181a', finish: 'plastic' } },
    ],
  },
  google_robot: { body: WHITE, parts: [{ name: /finger/, coat: { color: '#d9c8a8', finish: 'plastic' } }] },
  'armor-hello-robot-stretch-3': {
    body: { color: '#868686', finish: 'paint' },
    parts: [
      { name: /wheel|caster/, coat: { color: '#9a9c9e', finish: 'rubber' } },
      { name: /^link_mast$/, coat: { color: '#5e5e5e', finish: 'anodized' } },
      { name: /^link_(arm|lift|head|wrist|gripper|straight_gripper|DW3)/, coat: BLACK },
    ],
  },
  'armor-irobot-create3': { body: { color: '#4f5053', finish: 'plastic' } },
  'armor-tadeo-ecar': { body: { color: '#4a4a49', finish: 'paint' }, parts: [{ name: /wheel/, coat: TYRE }] },
  'armor-ingenuity': {
    body: { color: '#cfd1d3', finish: 'paint' },
    parts: [
      { name: /Blades|Leg/, coat: BLACK },
      // The solar panel, clear of the mast at the top of the fused body.
      { name: /MainBody/, within: { surfaces: [[-0.09, -0.22, -0.3], [0.09, 0.22, -0.205]] }, coat: { color: '#39404f', finish: 'anodized' } },
    ],
  },
  'armor-perseverance': {
    body: WHITE,
    parts: [{ name: /Rocker|Bogie/, coat: BLACK }, { name: /Wheel/, coat: { color: '#b4b6b8', finish: 'paint' } }],
  },
  'armor-turtlebot3-burger': { body: BLACK, parts: [{ name: /wheel/, coat: TYRE }] },
  'armor-yuhesen-fr-mini': { body: WHITE, parts: [{ name: /wheel/, coat: TYRE }] },
  // Estimate: base shell only.
  'armor-kobuki': { body: BLACK, parts: [{ name: /wheel/, coat: TYRE }] },
  leap_hand_right: { body: BLACK, parts: [{ name: /^(thumb_)?tip$/, coat: WHITE }] },
  allegro_hand_right: { body: BLACK, parts: [{ name: /_tip$/, coat: WHITE }] },
  // Estimate: a render sample; the printed parts are the maker's reference build.
  pisa_iit_softhand_right: SOFTHAND,
  pisa_iit_softhand_left: SOFTHAND,
  psyonic_ability_hand_right: { body: BLACK },
  psyonic_ability_hand_left: { body: BLACK },
  // Fingers were only photographed gloved, so they keep a neutral grey.
  qb_softhand2_right: QB,
  qb_softhand2_left: QB,
};

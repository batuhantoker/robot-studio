/** The eight people there are: their builds, faces and hair, and what they wear. */
import type { CUTS } from './body/hair';
import type { Body } from './body/measures';
import type { Face } from './body/skull';
import type { Collar } from './clothes/collar';

export interface Look {
  body: Body;
  face: Omit<Face, 'woman'> & { brows: number };
  skin: string;
  hair: { color: string; cut: keyof typeof CUTS | null; knot?: 'bun' | 'tail'; beard?: number };
  /** A jacket is gathered over the hips, a shirt hangs loose over the belt. */
  top: { color: string; trim: string; collar: Collar; short?: boolean; jacket?: boolean };
  trousers: { color: string; patch: string };
  shoes: string;
  gloves?: string;
  /** What they have on when nobody says. */
  helmet: { color: string; on?: boolean };
  vest: boolean;
}

/** The shared paints as cloth that has been washed: a little duller. */
const DYE = {
  slate: '#56616d', dark: '#363d45', coal: '#2a2e33', navy: '#2d3d55', blue: '#3c659c', sky: '#93a9bf', green: '#3d7f62', red: '#a53a3f', grey: '#8f979f', white: '#dcdfe1', sand: '#a39a8a',
} as const;
const SKIN = { fair: '#dfb7a1', light: '#d6a88f', olive: '#bf9676', tan: '#a87a5c', brown: '#7d543d', dark: '#694a3a' } as const;
const HAIR = { black: '#1b1a1b', dark: '#33261e', brown: '#553d2b', blond: '#a98a5c', red: '#7a4527', grey: '#8d8b88' } as const;
const HELMET = { white: '#e4e7ea', yellow: '#f2b51d', blue: '#2c64b4' } as const;

const man = (tall: number, broad: number, full: number): Body => ({ woman: false, tall, broad, full });
const woman = (tall: number, broad: number, full: number): Body => ({ woman: true, tall, broad, full });

/** By number, from 1. */
export const LOOKS: readonly Look[] = [
  {
    body: man(1.78, 1, 0), face: { jaw: 1, nose: 1, lips: 1, cheeks: 1, brows: 1 }, skin: SKIN.light, hair: { color: HAIR.dark, cut: 'short' },
    top: { color: DYE.blue, trim: DYE.navy, collar: 'turned', short: true }, trousers: { color: DYE.slate, patch: DYE.dark }, shoes: '#2b2c2f', helmet: { color: HELMET.white }, vest: true,
  },
  {
    body: woman(1.67, 0.98, -0.4), face: { jaw: 0.88, nose: 0.88, lips: 1.2, cheeks: 0.95, brows: 0.75 }, skin: SKIN.olive, hair: { color: HAIR.black, cut: 'tied', knot: 'bun' },
    top: { color: DYE.grey, trim: DYE.slate, collar: 'band' }, trousers: { color: DYE.dark, patch: DYE.coal }, shoes: '#3a3633', helmet: { color: HELMET.white }, vest: true,
  },
  {
    body: man(1.88, 1.07, 0.35), face: { jaw: 1.06, nose: 1.12, lips: 1.35, cheeks: 1.05, brows: 1.05 }, skin: SKIN.dark, hair: { color: HAIR.black, cut: 'crop', beard: 0.75 },
    top: { color: DYE.slate, trim: DYE.dark, collar: 'band', short: true }, trousers: { color: DYE.dark, patch: DYE.coal }, shoes: '#2b2c2f', gloves: '#3a3f45', helmet: { color: HELMET.yellow }, vest: true,
  },
  {
    body: woman(1.6, 1.03, 0.45), face: { jaw: 0.95, nose: 0.92, lips: 1.1, cheeks: 1.12, brows: 0.75 }, skin: SKIN.fair, hair: { color: HAIR.red, cut: 'tied', knot: 'tail' },
    top: { color: DYE.green, trim: '#2f644d', collar: 'turned', short: true }, trousers: { color: DYE.slate, patch: DYE.dark }, shoes: '#2b2c2f', helmet: { color: HELMET.white }, vest: false,
  },
  {
    body: man(1.72, 1.01, 0.95), face: { jaw: 1.05, nose: 1.12, lips: 0.85, cheeks: 1.2, brows: 1.2 }, skin: SKIN.fair, hair: { color: HAIR.grey, cut: 'thin' },
    top: { color: DYE.white, trim: DYE.white, collar: 'turned' }, trousers: { color: DYE.navy, patch: DYE.navy }, shoes: '#33291f', helmet: { color: HELMET.white, on: true }, vest: false,
  },
  {
    body: woman(1.75, 1.02, -0.1), face: { jaw: 0.9, nose: 1, lips: 1.35, cheeks: 1, brows: 0.8 }, skin: SKIN.brown, hair: { color: HAIR.black, cut: 'crop' },
    top: { color: DYE.navy, trim: DYE.coal, collar: 'stand', jacket: true }, trousers: { color: DYE.sand, patch: '#8a8274' }, shoes: '#3a3633', helmet: { color: HELMET.blue }, vest: false,
  },
  {
    body: man(1.83, 0.97, -0.6), face: { jaw: 0.94, nose: 0.92, lips: 1.05, cheeks: 0.95, brows: 0.95 }, skin: SKIN.tan, hair: { color: HAIR.black, cut: 'short', beard: 0.3 },
    top: { color: DYE.dark, trim: DYE.red, collar: 'stand', jacket: true }, trousers: { color: DYE.slate, patch: DYE.dark }, shoes: '#2b2c2f', helmet: { color: HELMET.yellow }, vest: false,
  },
  {
    body: woman(1.64, 1, 0.1), face: { jaw: 0.92, nose: 0.95, lips: 1, cheeks: 1.05, brows: 0.7 }, skin: SKIN.light, hair: { color: HAIR.blond, cut: 'bob' },
    top: { color: DYE.sky, trim: '#7d94ac', collar: 'turned' }, trousers: { color: DYE.navy, patch: '#253247' }, shoes: '#2b2c2f', helmet: { color: HELMET.white }, vest: true,
  },
];

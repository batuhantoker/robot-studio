/** Bases from the side, facing right: one drawing for each build, in the robot's own colour. */
import { BLUE, DARK, INK, LIGHT, METAL, box, disc, group, joint, line, shape, wheel } from './shapes';

export type BaseShape = 'rover' | 'platform' | 'chassis' | 'trolley' | 'puck' | 'cart' | 'dog' | 'wheeled dog';

const rover = (paint: string) => group(
  shape('M8 77L16 67H112L120 77V90H8Z', paint, INK, 2), box(17, 63, 94, 5), box(44, 77, 40, 16),
  box(54, 74, 20, 12, DARK), line('M58 78H70M58 82H70', 1.5, METAL), box(3, 81, 17, 7), box(108, 81, 17, 7),
  box(8, 74, 7, 4, '#dd4b43'), box(113, 74, 7, 4, LIGHT), wheel(30, 19), wheel(98, 19));

const platform = (paint: string) => group(
  wheel(32, 10), wheel(96, 10), box(6, 86, 116, 15, paint, 5), box(13, 79, 102, 8), box(6, 64, 116, 17, paint, 6), box(12, 62, 104, 4, DARK),
  box(12, 91, 14, 3, LIGHT, 1.5), box(102, 91, 14, 3, LIGHT, 1.5), box(12, 70, 9, 3, '#dd4b43', 1.5), box(107, 70, 9, 3, LIGHT, 1.5));

const chassis = (paint: string) => group(
  line('M26 88V72M102 88V72', 4, METAL), shape('M8 67H120L114 76H90L81 89H47L38 76H14Z', paint, INK, 2),
  box(18, 62, 92, 5), box(113, 69, 5, 4, LIGHT), box(10, 69, 5, 4, '#dd4b43'), wheel(26, 18), wheel(102, 18));

const trolley = (paint: string) => group(
  line('M33 82V36Q33 28 41 28H83Q91 28 92 36L97 82', 4), shape('M40 90H88L79 100H49Z', DARK),
  box(20, 81, 88, 10, paint, 4), box(20, 80, 88, 4, INK), wheel(32, 9), wheel(96, 9));

const puck = (paint: string) => group(
  wheel(64, 10), box(16, 88, 96, 13, INK, 6), box(16, 78, 96, 15, paint, 7), box(20, 74, 88, 5, DARK, 2.5), box(101, 84, 8, 4, BLUE));

const cart = (paint: string) => group(
  box(26, 66, 76, 30, paint, 6), box(26, 62, 76, 6, INK, 3), box(84, 76, 12, 9, DARK), box(86, 78, 8, 4, BLUE), wheel(50, 18), disc(92, 101, 7, METAL));

const body = (paint: string) => group(
  shape('M9 41L21 34H106L119 43V53L104 59H25L9 52Z'), box(23, 36, 84, 16, paint, 6), box(110, 42, 10, 7, BLUE));

const dog = (paint: string) => group(
  line('M31 51L44 78 21 104M99 51L81 78 104 104', 7), body(paint),
  line('M32 49L17 75 34 103M96 49L80 75 97 103', 8, METAL), joint(32, 49), joint(96, 49), joint(17, 75), joint(80, 75), box(28, 102, 12, 6), box(91, 102, 12, 6));

const wheeledDog = (paint: string) => group(
  line('M31 51L12 77 31 95M99 51L80 77 100 95', 7), body(paint),
  line('M32 49L17 75 32 96M96 49L80 75 96 96', 8, METAL), joint(32, 49), joint(96, 49), joint(17, 75), joint(80, 75), wheel(32, 12), wheel(96, 12));

export const BASE_SHAPES: Record<BaseShape, (paint: string) => SVGElement> = { rover, platform, chassis, trolley, puck, cart, dog, 'wheeled dog': wheeledDog };

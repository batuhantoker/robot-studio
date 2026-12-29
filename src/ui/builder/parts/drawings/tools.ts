/** Tools pointing down from the end of an arm. */
import type { EffectorKind } from '../../../../core/robot/schema/types';
import { BLUE, DARK, GROUND, INK, LIGHT, METAL, box, disc, group, line, shape } from './shapes';

const flange = () => group(box(52, 8, 24, 18, METAL), box(42, 24, 44, 9, INK, 3));

const parallel = () => group(flange(), box(36, 33, 56, 24, DARK, 5), box(46, 41, 36, 5, BLUE), box(30, 57, 68, 8, INK, 3),
  shape('M34 65H50V96L44 104H38Z', METAL, INK, 2.5), shape('M94 65H78V96L84 104H90Z', METAL, INK, 2.5), box(49, 82, 5, 20, INK, 1), box(74, 82, 5, 20, INK, 1));

const threeFinger = () => group(flange(), box(38, 33, 52, 22, DARK, 8), box(48, 40, 32, 5, BLUE),
  line('M64 55V98', 11), line('M64 56V97', 6, METAL), line('M44 53L28 74 46 102', 11), line('M44 53L28 74 46 101', 6, METAL),
  line('M84 53L100 74 82 102', 11), line('M84 53L100 74 82 101', 6, METAL));

const softGripper = () => group(flange(), shape('M42 33H86Q96 44 96 60H32Q32 44 42 33Z', DARK), box(46, 45, 36, 5, BLUE), box(30, 60, 68, 7, METAL, 2),
  ...['M44 67C26 80 30 95 47 105', 'M64 67V105', 'M84 67C102 80 98 95 81 105'].flatMap((d) => [line(d, 14), line(d, 9, BLUE)]),
  line('M31 77L40 82M30 87L40 89M36 98L44 95M60 78H68M60 87H68M60 96H68M97 77L88 82M98 87L88 89M92 98L84 95', 2));

const cartonClamp = () => group(flange(), shape('M18 46L46 33H82L110 46V54H18Z', DARK), box(50, 40, 28, 5, BLUE), box(14, 54, 100, 7, INK, 3),
  shape('M14 61H34V68H23V104H14Z', METAL, INK, 2.5), shape('M114 61H94V68H105V104H114Z', METAL, INK, 2.5), box(24, 74, 5, 29, INK, 1), box(99, 74, 5, 29, INK, 1));

const suction = () => group(flange(), box(54, 33, 20, 24, METAL), box(50, 44, 28, 8, DARK, 3), line('M78 48H98V30', 4, BLUE),
  shape('M52 57H76L82 76H46Z', DARK), shape(`M46 76H82L98 ${GROUND - 4}H30Z`, BLUE, INK, 2.5));

const vacuumPad = () => group(flange(), box(34, 33, 60, 24, DARK, 5), box(48, 41, 32, 5, BLUE), box(12, 57, 104, 9, METAL, 3),
  ...[24, 44, 64, 84, 104].map((x) => group(box(x - 4, 66, 8, 7, INK, 1), shape(`M${x - 5} 73H${x + 5}L${x + 8} 79 ${x + 5} 84 ${x + 8} 90 ${x + 5} 94 ${x + 9} ${GROUND - 4}H${x - 9}L${x - 5} 94 ${x - 8} 90 ${x - 5} 84 ${x - 8} 79Z`, BLUE, INK, 2))));

const panelGripper = () => group(flange(), box(42, 33, 44, 9, METAL, 2), box(90, 32, 22, 11, DARK, 2), box(95, 35.5, 12, 4, BLUE), box(8, 43, 112, 11, METAL, 2), box(6, 42, 6, 13, INK, 1), box(116, 42, 6, 13, INK, 1),
  ...[22, 64, 106].flatMap((x) => [box(x - 7, 54, 14, 9, INK, 2), line(`M${x} 62V84`, 4, METAL), line(`M${x - 5} 65L${x + 5} 68 ${x - 5} 71 ${x + 5} 74 ${x - 5} 77 ${x + 5} 80`, 2),
    shape(`M${x - 4} 83H${x + 4}V87L${x + 8} 91 ${x + 6} 95 ${x + 14} ${GROUND - 4}H${x - 14}L${x - 6} 95 ${x - 8} 91 ${x - 4} 87Z`, BLUE, INK, 2.5)]));

const wheelGripper = () => group(flange(), box(44, 32, 40, 7, METAL, 2), ...[46, 78].map((x) => box(x, 39, 4, 23, METAL, 1)), ...[53, 61, 69].map((x) => box(x, 40, 6, 20, DARK, 2)), box(18, 51, 22, 8, METAL, 3), box(88, 51, 22, 8, METAL, 3),
  box(10, 61, 108, 8, METAL, 2), ...[57, 64, 71].flatMap((x) => [line(`M${x} 69V84`, 2.5), box(x - 3, 82, 6, 10, INK, 1)]), box(14, 69, 24, 7, INK, 2), box(90, 69, 24, 7, INK, 2), box(56, 45, 16, 4, BLUE),
  shape('M12 76H34V82H20V108H12Z', METAL, INK, 2.5), shape('M116 76H94V82H108V108H116Z', METAL, INK, 2.5), box(20, 90, 5, 17, INK, 1), box(103, 90, 5, 17, INK, 1));

const magnet = () => group(flange(), box(36, 33, 56, 38, DARK, 6), box(36, 58, 56, 5, BLUE), box(38, 71, 52, 10, INK, 3),
  box(44, 80, 14, 25, METAL, 2), box(70, 80, 14, 25, METAL, 2), box(40, 90, 48, 8, INK, 3));

const torch = () => group(flange(), box(48, 33, 32, 26, DARK, 5), line('M64 59V72Q64 82 74 88L82 93', 13), line('M64 60V72Q64 82 74 88L81 92', 8, METAL),
  shape('M78 86L96 98 90 106 73 96Z', '#c27a45', INK, 2), line('M94 103L101 108', 3));

const weldGun = () => group(flange(), shape('M36 33H78L104 40 110 48V66H92L86 60H36Z', METAL, INK, 2.5), box(68, 42, 32, 17, DARK, 3), box(73, 48, 22, 4.5, BLUE), disc(60, 50, 4, INK), box(38, 36, 16, 26, LIGHT, 3),
  shape('M96 66H110V98L104 107H58V98H90L96 92Z', METAL, INK, 2.5), ...[74, 84, 94].flatMap((y) => disc(103, y, 2.6, INK)), ...[72, 82].map((x) => disc(x, 102.5, 2.2, INK)),
  shape('M41 62H51V72L48 82H44L41 72Z', '#c27a45', INK, 2), shape('M44 86H48L51 92V97H60V107H50Q41 107 41 98V92Z', '#c27a45', INK, 2), line('M36 84L26 80M36 87L24 90M56 83L64 78M56 86L66 88', 2, '#e08a2c'));

const spindle = () => group(flange(), box(40, 33, 48, 40, DARK, 6), box(40, 44, 48, 6, BLUE), shape('M48 73H80L74 85H54Z', METAL, INK, 2),
  box(59, 85, 10, 20, LIGHT, 1), line('M59 91L69 87M59 98L69 94M60 104L69 101', 2));

const screwdriver = () => group(flange(), box(43, 32, 42, 36, DARK, 6), box(43, 41, 42, 5, BLUE), box(53, 68, 22, 9, INK, 2), box(58, 77, 12, 8, METAL, 1), line('M64 85V92', 4),
  box(56, 91, 16, 7, '#c99a3a', 2), line('M64 98V108', 5, '#c99a3a'), line('M60 102L68 100M60 106L68 104', 1.5));

const sander = () => group(flange(), box(84, 44, 26, 22, DARK, 5), shape('M86 72H112V69H122V86H112V82H86Z', INK, INK, 2), box(34, 33, 58, 38, DARK, 7), box(34, 50, 58, 5, BLUE),
  shape('M32 71H94L102 82V89H24V82Z', INK, INK, 2), shape('M30 90H96L108 99H18Z', METAL, INK, 2.5), box(18, 99, 90, 7, '#c27a45', 1));

const dispenser = () => group(flange(), box(28, 33, 70, 8, INK, 3), box(76, 41, 20, 30, '#d08a2c', 2), box(74, 41, 24, 5, INK, 1), box(48, 41, 22, 24, DARK, 3), box(48, 47, 22, 5, BLUE), box(55, 65, 8, 6, METAL),
  box(46, 71, 52, 12, METAL, 4), box(53, 83, 16, 6, INK, 1), shape(`M56 89H66L62.5 ${GROUND - 4}H59.5Z`, LIGHT, INK, 2));

const sprayGun = () => group(flange(), box(80, 50, 18, 28, METAL, 3), box(54, 33, 20, 10, INK, 2), box(50, 43, 28, 8, METAL, 2), box(46, 50, 36, 27, BLUE, 5), box(44, 77, 40, 8, INK, 2),
  shape('M48 85H80V89L74 99H70L72 90H56L58 99H54L48 89Z', METAL, INK, 2), line('M64 93V95M56 102L52 108M64 101V108M72 102L76 108', 3, BLUE));

const scanner = () => group(flange(), box(57, 32, 14, 10, METAL, 1), line('M50 48L24 62V84M78 48L104 62V84M50 48H78M24 84H104', 3.5), box(48, 38, 32, 34, LIGHT, 5), box(48, 46, 32, 4, BLUE, 1),
  box(26, 68, 76, 9, DARK, 3), box(30, 64, 19, 23, INK, 5), box(79, 64, 19, 23, INK, 5), box(34, 85, 11, 4, BLUE, 1), box(83, 85, 11, 4, BLUE, 1), box(56, 74, 16, 16, INK, 3),
  ...[24, 104].flatMap((x) => [disc(x, 62, 5, DARK), disc(x, 62, 2.4, LIGHT), disc(x, 84, 5, DARK), disc(x, 84, 2.4, LIGHT)]), line(`M60 92L40 ${GROUND - 2}M64 92V${GROUND - 2}M68 92L88 ${GROUND - 2}`, 2, BLUE));

const none = () => group(box(48, 8, 32, 40, METAL, 3), box(34, 46, 60, 12, INK, 4), line('M44 66V72M64 66V72M84 66V72', 5, LIGHT));

export const TOOL_SHAPES: Record<EffectorKind, () => SVGElement> = { parallel, three_finger: threeFinger, soft_gripper: softGripper, carton_clamp: cartonClamp, suction, vacuum_pad: vacuumPad, panel_gripper: panelGripper, wheel_gripper: wheelGripper, magnet, torch, weld_gun: weldGun, spindle, screwdriver, sander, dispenser, spray_gun: sprayGun, scanner, flange: none };

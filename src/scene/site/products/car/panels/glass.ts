/** The windows: panes a little deeper than the sheet round them, black along their edges. The windscreen brings the strip below it, the side windows the covers of the posts and the mirror. */
import type * as THREE from 'three';
import { add, scale } from '../../../../../core/math/linear/vec';
import { off, piece } from '../../../../../core/site/products/car/body/path';
import { PANE } from '../../../../../core/site/products/car/joints/flanges';
import { ACROSS, WINDOWS } from '../../../../../core/site/products/car/lines/across';
import { LINES } from '../../../../../core/site/products/car/lines/side';
import { type Cuts, type Frame, back, cut, mirrored, net, sunk } from '../sheet/net';
import { drawnBack, joined, pulled, rim } from '../sheet/rim';
import { Sheet } from '../sheet/sheet';
import { mirror } from './mirror';
import { WIDE } from './top';

const L = LINES, W = WINDOWS;

/** A pane with this outline: the glass itself, and behind it a black border so wide. */
function pane(glass: Sheet, black: Sheet, frame: Frame, across: number, outline: Cuts, wide: number): void {
  const whole = net(frame, across), [edge] = joined([rim({ back: PANE.gap, bends: [] }, outline)], [whole]), at = pulled(edge);
  glass.net(sunk(drawnBack(whole, [edge]), PANE.deep));
  const row = (over: number, deep: number, shade: number, way: number) => at.map((p, i) => black.corner(add(p, add(scale(edge.over[i], over), scale(edge.n[i], -deep))), scale(edge.n[i], way), shade));
  // The glass is flat between its corners: further in the border has to lie deeper, or it comes through.
  black.strip(row(0, PANE.deep + 0.001, 1, 1), row(-wide, PANE.deep + PANE.thick - 0.0005, 1, 1));
  black.strip(row(0, PANE.deep + PANE.thick, 0.8, -1), row(-wide, PANE.deep + PANE.thick, 0.8, -1));
  black.bent({ ...edge, p: at.map((p, i) => add(p, scale(edge.n[i], -PANE.deep))), back: 0 }, [{ down: PANE.thick }]);
}

export function windscreen(glass: THREE.Material, black: THREE.Material): THREE.Mesh[] {
  const [g, b] = [new Sheet(), new Sheet()], line = [cut(L.screen, 8)], foot = [cut(ACROSS.foot, 14)], header = [cut(ACROSS.header, WIDE)];
  pane(g, b, { from: line, to: mirrored(line), start: foot, end: header }, 1, [...line, ...header, ...back(mirrored(line)), ...back(foot)], 0.045);
  // The strip below it, on under the bonnet's edge.
  const strip = net({ from: foot, to: [cut(off(ACROSS.cowl, 0.009, 0), 14)] }, [0.5, 1]);
  b.net(sunk(strip, (_, v) => 0.004 + 0.02 * v)).back(sunk(strip, (_, v) => 0.007 + 0.02 * v));
  return [g.mesh(glass), b.mesh(black)];
}

export function windowRear(glass: THREE.Material, black: THREE.Material): THREE.Mesh[] {
  const [g, b] = [new Sheet(), new Sheet()], line = [cut(W.back.side, 5)], start = [cut(W.back.under, 14)], end = [cut(W.back.over, WIDE)];
  pane(g, b, { from: line, to: mirrored(line), start, end }, 1, [...line, ...end, ...back(mirrored(line)), ...back(start)], 0.04);
  return [g.mesh(glass), b.mesh(black)];
}

export function windows(glass: THREE.Material, black: THREE.Material, gloss: THREE.Material): THREE.Mesh[] {
  const [g, b, c] = [new Sheet(), new Sheet(), new Sheet()], F = W.front, R = W.rear;
  const front = { from: [cut(F.over, 12)], to: back([cut(F.under, 12)]), end: [cut(F.post, 5)] };
  pane(g, b, front, 5, [...front.from, ...front.end, cut(F.under, 12)], 0.012);
  const rear = { from: [cut(R.post, 5), cut(R.over, 7)], to: [...back([cut(R.under, 6)]), ...back([cut(R.behind, 6)])] };
  pane(g, b, rear, 6, [...rear.from, cut(R.behind, 6), cut(R.under, 6)], 0.012);
  // Over the frames on both sides of the gap between the doors.
  const trim = (from: Cuts) => c.net(sunk(net({ from, to: [cut(piece(L.post, 0, 0.893), 5)] }, [0.93]), -0.0012));
  trim(back([cut(F.post, 5)]));
  trim([cut(R.post, 5)]);
  mirror(c);
  return [g.mesh(glass), b.mesh(black), c.mesh(gloss)];
}

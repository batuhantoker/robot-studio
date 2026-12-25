// Parts that a maker's model leaves out, as plain shapes that are only drawn: [name, type, size, pos, quat], in metres.
export const trim = (tag, parts) => parts
  .map(([name, type, size, pos, quat = [1, 0, 0, 0]], i) => {
    const list = (v) => v.map((n) => +n.toFixed(5)).join(' ');
    return `<geom name="${name}_${tag}${i}" type="${type}" size="${list(size)}" pos="${list(pos)}" quat="${list(quat)}" contype="0" conaffinity="0" group="1" density="0"/>`;
  })
  .join('');

// The rollers of a mecanum wheel that turns about y. With `slant` 1 the one on the floor runs ahead and to the right.
export function rollers({ radius, width, thick, count, slant }) {
  const h = Math.SQRT1_2, long = (width / 2) / h;
  return Array.from({ length: count }, (_, k) => {
    const turn = (2 * Math.PI * k) / count, c = Math.cos(turn / 2), s = Math.sin(turn / 2);
    const at = [(radius - thick) * Math.sin(turn), 0, (radius - thick) * Math.cos(turn)];
    return ['roller', 'ellipsoid', [thick, thick, long], at, [c * h - (s * slant) / 2, -c / 2, (c * slant) / 2 + s * h, s / 2]];
  });
}

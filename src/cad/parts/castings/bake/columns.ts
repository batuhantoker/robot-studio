/** Rows of whole numbers as bytes that zip well: each number as its difference to the one in the row before, column after column, their low bytes apart from their high ones. */
type Rows = Uint16Array | Int16Array | Uint32Array;

/** A small number of either sign as a small one without, and back. */
const fold = (v: number): number => (v << 1) ^ (v >> 31), unfold = (v: number): number => (v >>> 1) ^ -(v & 1);

/** `wide` numbers a row, each in so many `bytes`, 3 at the most. */
export function toColumns(rows: Rows, wide: number, bytes: number): Uint8Array {
  const n = rows.length / wide, out = new Uint8Array(rows.length * bytes), spare = 32 - 8 * bytes;
  for (let c = 0; c < wide; c++) for (let i = 0, last = 0; i < n; i++) {
    const v = rows[i * wide + c], d = fold(((v - last) << spare) >> spare);
    for (let b = 0; b < bytes; b++) out[(c * bytes + b) * n + i] = d >>> (8 * b);
    last = v;
  }
  return out;
}

/** Back into `rows`, which are as many as there were. */
export function fromColumns<T extends Rows>(columns: Uint8Array, rows: T, wide: number, bytes: number): T {
  const n = rows.length / wide, all = 2 ** (8 * bytes) - 1;
  for (let c = 0; c < wide; c++) for (let i = 0, last = 0; i < n; i++) {
    let d = 0;
    for (let b = 0; b < bytes; b++) d |= columns[(c * bytes + b) * n + i] << (8 * b);
    rows[i * wide + c] = last = (last + unfold(d)) & all;
  }
  return rows;
}

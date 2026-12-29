/** A short text for a lot of numbers. The same ones in the same order always have the same one, and no two lists that differ are ever to be expected to share it. */

const turned = (v: number, by: number): number => (v << by) | (v >>> (32 - by));

/** What came of the lists that were read before. */
const known = new WeakMap<object, readonly number[]>();

export class Digest {
  private a = 0x2f0b4c47;
  private b = 0x9747b28c;

  add(numbers: ArrayLike<number>): this {
    const words = wordsOf(numbers);
    this.takes(words.length);
    for (let i = 0; i < words.length; i++) this.takes(words[i]);
    return this;
  }

  /** One that nobody will change: it is read through only the first time. */
  keep(numbers: ArrayLike<number>): this {
    const marks = known.get(numbers) ?? new Digest().add(numbers).marks;
    known.set(numbers, marks);
    return this.add(marks);
  }

  get text(): string {
    return this.marks.map((v) => v.toString(36)).join(' ');
  }

  private get marks(): readonly number[] {
    return [this.a >>> 0, this.b >>> 0];
  }

  private takes(word: number): void {
    this.a = (Math.imul(turned(this.a ^ Math.imul(turned(Math.imul(word, 0xcc9e2d51), 15), 0x1b873593), 13), 5) + 0xe6546b64) | 0;
    this.b = (Math.imul(turned(this.b ^ Math.imul(turned(Math.imul(word, 0x85ebca6b), 16), 0xc2b2ae35), 12), 5) + 0x38b34ae5) | 0;
  }
}

/** Fractions as they are in memory, or none of what comes after the point would count. */
function wordsOf(numbers: ArrayLike<number>): ArrayLike<number> {
  if (numbers instanceof Uint32Array || numbers instanceof Uint16Array || numbers instanceof Uint8Array || numbers instanceof Int32Array) return numbers;
  const { buffer, byteOffset, byteLength } = numbers instanceof Float32Array || numbers instanceof Float64Array ? numbers : Float64Array.from(numbers);
  return new Uint32Array(buffer, byteOffset, byteLength / 4);
}

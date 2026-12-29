/** Everything on its way through a site, by its id: what brought it in, and when; and how long the last that went out had taken. */

/** That is the mean of so many. */
const LATEST = 10;

export class Journeys {
  /** So many came in and went out since the start. */
  came = 0;
  went = 0;
  private readonly all = new Map<string, { by: string; at: number | null }>();
  private readonly took: number[] = [];

  /** The first to come in first. */
  get ids(): string[] {
    return [...this.all.keys()];
  }

  /** Seconds from in to out; null before one has gone out. */
  get takes(): number | null {
    return this.took.length ? this.took.reduce((a, b) => a + b) / this.took.length : null;
  }

  /** What brought it in; undefined for what isn't on its way. */
  by(id: string): string | undefined {
    return this.all.get(id)?.by;
  }

  /** Without a time where it had come some of the way before. */
  begins(id: string, by: string, time: number | null): void {
    this.came++;
    this.all.set(id, { by, at: time });
  }

  /** It is out, if it had come in. */
  ends(id: string, time: number): void {
    const since = this.all.get(id);
    if (!since) return;
    this.all.delete(id);
    this.went++;
    if (since.at !== null) this.took.push(time - since.at);
    if (this.took.length > LATEST) this.took.shift();
  }

  /** It isn't on its way any more, and didn't go out either. */
  drops(id: string): void {
    this.all.delete(id);
  }

  clear(): void {
    [this.came, this.went, this.took.length] = [0, 0, 0];
    this.all.clear();
  }
}

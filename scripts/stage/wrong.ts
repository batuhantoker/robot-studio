/** What keeps the command from doing what it was asked for, a sentence for each. */
export class Wrong extends Error {
  constructor(readonly all: readonly string[]) {
    super(all.join('\n'));
  }
}

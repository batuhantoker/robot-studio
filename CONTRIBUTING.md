# Contributing

## How the code is laid out

- No code file has more than 200 lines. Tests, scripts and styles count too, data files don't.
- Source files sit at `src/<layer>/<topic>/[<part>/]file.ts`. The [README](README.md#layout) lists the layers.
- No folder has more than 12 code files side by side. Group them by what they are for, in a folder named after that. Only lists with one file for each maker may be longer.
- Tests mirror the source: `src/core/collision/` is tested in `test/core/collision/`.

`test/layout.test.ts` fails when a file breaks one of these.

## Before a pull request

```bash
npm run typecheck
npm test
```

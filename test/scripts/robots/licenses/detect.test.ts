/** Which license a text is read as. */
import { expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { detectSpdx } from '../../../../scripts/robots/licenses/detect.mjs';

const BSD = 'Redistribution and use in source and binary forms, with or without\nmodification, are permitted provided that…';
const THIRD = 'Neither the name of the copyright holder nor…';
const APACHE = 'Apache License\n   Version 2.0, January 2004';

it('takes the license a text begins with, not one it lists further down', () => {
  expect(detectSpdx(`BSD 3-Clause License\n${BSD}\n${THIRD}\n\nPortions of the code:\n${APACHE}`)).toBe('BSD-3-Clause');
  expect(detectSpdx(`${APACHE}\n\nBundled software:\n${BSD}\n${THIRD}`)).toBe('Apache-2.0');
});

it('tells the variants apart', () => {
  expect(detectSpdx(BSD)).toBe('BSD-2-Clause');
  expect(detectSpdx('Creative Commons Attribution-ShareAlike 4.0 International')).toBe('CC-BY-SA-4.0');
  expect(detectSpdx('see http://creativecommons.org/licenses/by/4.0/')).toBe('CC-BY-4.0');
  expect(detectSpdx('SPDX-License-Identifier: MIT')).toBe('MIT');
});

it('knows no license in terms that are none, or that forbid a changed copy', () => {
  expect(detectSpdx('Terms and Conditions for Use of Graphical Documentation')).toBeNull();
  expect(detectSpdx('Attribution-NoDerivatives 4.0 International')).toBeNull();
  expect(detectSpdx(`SPDX-License-Identifier: LicenseRef-Own\n${BSD}`)).toBeNull();
  expect(detectSpdx(`Terms of Use\n${'You may not pass this on. '.repeat(100)}\nBundled software:\n${BSD}`)).toBeNull();
});

/** What holds for the files of a robot, read from small checkouts. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { findLicense } from '../../../../scripts/robots/licenses/find.mjs';

const BSD = 'Copyright (c) 2020 Maker\nRedistribution and use in source and binary forms, with or without modification, are permitted\nNeither the name…';
const APACHE = 'Apache License\nVersion 2.0, January 2004';
const pkg = (license: string) => `<package><name>x</name><license>${license}</license></package>`;

const made: string[] = [];
function checkout(files: Record<string, string>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'licenses-'));
  made.push(dir);
  for (const [rel, text] of Object.entries({ 'x/robot.urdf': '<robot/>', 'x/meshes/a.stl': 'solid', ...files })) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}
function read(files: Record<string, string>, used = ['x/robot.urdf', 'x/meshes/a.stl']) {
  const dir = checkout(files), found = findLicense(used.map((rel) => path.join(dir, rel)), [{ dir }]);
  return { ...found, from: found.texts.map((t: { label: string }) => t.label) };
}
afterEach(() => made.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

describe('each file has what is stated nearest to it', () => {
  it('finds the terms beside the meshes, and does not publish what it can’t read', () => {
    const found = read({ LICENSE: BSD, 'x/meshes/LICENSE.txt': 'Terms and Conditions for Graphical Documentation' });
    expect(found).toMatchObject({ spdx: null, from: ['LICENSE', 'x/meshes/LICENSE.txt'] });
    expect(found.note).toBe('unrecognised license text in x/meshes/LICENSE.txt; read it before reuse');
  });

  it('names both when two apply that it knows', () => {
    expect(read({ LICENSE: BSD, 'x/meshes/LICENSE': 'Attribution 4.0 International' })).toMatchObject({ spdx: 'BSD-3-Clause AND CC-BY-4.0', note: undefined });
  });

  it('leaves out what lies beside meshes of another robot', () => {
    expect(read({ LICENSE: BSD, 'x/others/LICENSE.txt': 'Terms' })).toMatchObject({ spdx: 'BSD-3-Clause', from: ['LICENSE'] });
  });

  it('looks on in the repository for what came out of a zip', () => {
    const dir = checkout({ LICENSE: APACHE, 'x/robot.zip': '' }), zip = checkout({});
    const found = findLicense([path.join(zip, 'x/robot.urdf')], [{ dir, key: 'maker/repo' }, { dir: zip, zip: path.join(dir, 'x/robot.zip') }]);
    expect(found.spdx).toBe('Apache-2.0');
  });
});

describe('REUSE', () => {
  const header = '<!-- SPDX-FileCopyrightText: 2026, Maker Inc.\nSPDX-License-Identifier: Apache-2.0 -->\n<robot/>';

  it('takes the text from LICENSES/ and the copyright line from the file', () => {
    const found = read({ 'LICENSES/Apache-2.0.txt': APACHE, 'x/package.xml': pkg('Apache-2.0'), 'x/robot.urdf': header });
    expect(found).toMatchObject({ spdx: 'Apache-2.0', from: ['LICENSES/Apache-2.0.txt', 'x/robot.urdf'], note: undefined });
    expect(found.texts[1].text).toContain('2026, Maker Inc.');
  });

  it('reads a .license beside a file, and a REUSE.toml above it', () => {
    const toml = (id: string) => `version = 1\n[[annotations]]\npath = ["x/meshes/**"]\nSPDX-License-Identifier = "${id}"\n`;
    expect(read({ LICENSE: BSD, 'x/meshes/a.stl.license': 'SPDX-License-Identifier: LicenseRef-Own' })).toMatchObject({ spdx: null });
    expect(read({ LICENSE: BSD, 'REUSE.toml': toml('LicenseRef-Own') }).spdx).toBeNull();
    expect(read({ LICENSE: BSD, 'REUSE.toml': toml('MIT') }).spdx).toBe('BSD-3-Clause AND MIT');
  });
});

describe('what goes along, and what is said when it is missing', () => {
  it('takes notices along, and copyright lines only where the text lacks them', () => {
    const found = read({ LICENSE: BSD, NOTICE: 'Uses parts of y', 'x/robot.urdf': '<!-- Copyright 2020 Maker. All rights reserved. --><robot/>' });
    expect(found.from).toEqual(['LICENSE', 'NOTICE']);
  });

  it('adds the standard Apache text, which every copy has to carry', () => {
    const found = read({ 'x/package.xml': pkg('ASL 2.0') });
    expect(found).toMatchObject({ spdx: 'Apache-2.0', from: ['Apache-2.0.txt'] });
    expect(found.texts[0].text).toContain('TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION');
  });

  it('says what a BSD without text lacks, and does not publish one without its variant', () => {
    expect(read({ 'x/package.xml': pkg('BSD-3') })).toMatchObject({ spdx: 'BSD-3-Clause', texts: [], note: expect.stringMatching(/neither the license text nor its copyright line/) });
    expect(read({ 'x/package.xml': pkg('BSD') })).toMatchObject({ spdx: null, note: expect.stringMatching(/"BSD" \(variant unknown\)/) });
    expect(read({})).toMatchObject({ spdx: null, texts: [], note: 'no license found upstream — local use only, do not redistribute' });
  });

  it('passes over the license the fusion2urdf exporter writes into its packages', () => {
    const exporters = 'MIT License\nCopyright (c) 2018 Toshinori Kitamura\nPermission is hereby granted, free of charge…';
    expect(read({ LICENSE: BSD, 'x/LICENSE': exporters }).spdx).toBe('BSD-3-Clause');
    expect(read({ 'x/LICENSE': exporters, 'x/package.xml': pkg('TODO') }).spdx).toBeNull();
  });

  it('notes a package.xml that names another license than the text', () => {
    expect(read({ LICENSE: APACHE, 'x/package.xml': pkg('BSD') })).toMatchObject({ spdx: 'Apache-2.0', note: 'x/package.xml declares "BSD"' });
  });
});

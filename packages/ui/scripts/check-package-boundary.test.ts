import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { runCheck } from './check-package-boundary';

function createFixture(packageJson: unknown) {
  const packageDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'zcat-ui-boundary-'),
  );
  fs.mkdirSync(path.join(packageDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(packageDir, 'dist'), { recursive: true });
  fs.writeFileSync(
    path.join(packageDir, 'package.json'),
    JSON.stringify(packageJson, null, 2),
  );
  return packageDir;
}

describe('check-package-boundary', () => {
  it('fails when an exports target does not exist', () => {
    const packageDir = createFixture({
      main: './dist/index.js',
      types: './dist/index.d.ts',
      exports: {
        '.': {
          types: './dist/index.d.ts',
          import: './dist/index.js',
        },
        './index.css': {
          style: './src/index.css',
          default: './src/index.css',
        },
      },
      sideEffects: ['**/*.css'],
    });
    fs.writeFileSync(path.join(packageDir, 'dist/index.js'), '');
    fs.writeFileSync(path.join(packageDir, 'src/index.css'), '');

    try {
      expect(runCheck(packageDir)).not.toBe(0);
    } finally {
      fs.rmSync(packageDir, { recursive: true, force: true });
    }
  });

  it('fails when sideEffects contains a non-CSS entry', () => {
    const packageDir = createFixture({
      main: './dist/index.js',
      types: './dist/index.d.ts',
      exports: {
        '.': {
          types: './dist/index.d.ts',
          import: './dist/index.js',
        },
        './index.css': {
          style: './src/index.css',
          default: './src/index.css',
        },
      },
      sideEffects: ['**/*.css', './dist/index.js'],
    });
    fs.writeFileSync(path.join(packageDir, 'dist/index.js'), '');
    fs.writeFileSync(path.join(packageDir, 'dist/index.d.ts'), '');
    fs.writeFileSync(path.join(packageDir, 'src/index.css'), '');

    try {
      expect(runCheck(packageDir)).not.toBe(0);
    } finally {
      fs.rmSync(packageDir, { recursive: true, force: true });
    }
  });
});

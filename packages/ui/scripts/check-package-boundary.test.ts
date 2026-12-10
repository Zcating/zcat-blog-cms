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

  const fullExports = {
    '.': { types: './dist/index.d.ts', import: './dist/index.js' },
    './index.css': {
      style: './src/index.css',
      default: './src/index.css',
    },
    './design/*': {
      types: './dist/design/*/index.d.ts',
      import: './dist/design/*/index.js',
    },
    './shadcn/ui/*': {
      types: './dist/shadcn/ui/*.d.ts',
      import: './dist/shadcn/ui/*.js',
    },
    './shadcn/lib/utils': {
      types: './dist/shadcn/lib/utils.d.ts',
      import: './dist/shadcn/lib/utils.js',
    },
    './shadcn/lib/*': {
      types: './dist/shadcn/lib/*.d.ts',
      import: './dist/shadcn/lib/*.js',
    },
    './shadcn/hooks/*': {
      types: './dist/shadcn/hooks/*.d.ts',
      import: './dist/shadcn/hooks/*.js',
    },
    './utils': {
      types: './dist/utils/index.d.ts',
      import: './dist/utils/index.js',
    },
  };

  function writeFiles(packageDir: string, files: string[]) {
    for (const file of files) {
      const filePath = path.join(packageDir, file);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, '');
    }
  }

  it('accepts the multi module exports when every wildcard target has a match', () => {
    const packageDir = createFixture({
      main: './dist/index.js',
      types: './dist/index.d.ts',
      exports: fullExports,
      sideEffects: ['**/*.css'],
    });
    writeFiles(packageDir, [
      'dist/index.js',
      'dist/index.d.ts',
      'dist/design/z-view/index.js',
      'dist/design/z-view/index.d.ts',
      'dist/shadcn/ui/button.js',
      'dist/shadcn/ui/button.d.ts',
      'dist/shadcn/lib/utils.js',
      'dist/shadcn/lib/utils.d.ts',
      'dist/shadcn/hooks/use-mobile.js',
      'dist/shadcn/hooks/use-mobile.d.ts',
      'dist/utils/index.js',
      'dist/utils/index.d.ts',
      'src/index.css',
    ]);

    try {
      expect(runCheck(packageDir)).toBe(0);
    } finally {
      fs.rmSync(packageDir, { recursive: true, force: true });
    }
  });

  it('fails when a wildcard target matches no file', () => {
    const packageDir = createFixture({
      main: './dist/index.js',
      types: './dist/index.d.ts',
      exports: fullExports,
      sideEffects: ['**/*.css'],
    });
    writeFiles(packageDir, [
      'dist/index.js',
      'dist/index.d.ts',
      'dist/design/z-view/index.js',
      'dist/design/z-view/index.d.ts',
      'dist/shadcn/ui/button.js',
      'dist/shadcn/ui/button.d.ts',
      'dist/shadcn/lib/utils.js',
      'dist/shadcn/lib/utils.d.ts',
      'dist/utils/index.js',
      'dist/utils/index.d.ts',
      'src/index.css',
    ]);

    try {
      expect(runCheck(packageDir)).not.toBe(0);
    } finally {
      fs.rmSync(packageDir, { recursive: true, force: true });
    }
  });
});

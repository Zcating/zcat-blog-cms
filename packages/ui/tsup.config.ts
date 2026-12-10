import { defineConfig } from 'tsup';

export default defineConfig((options) => ({
  entry: [
    'src/**/*.ts',
    'src/**/*.tsx',
    'src/**/*.css',
    '!src/**/*.test.ts',
    '!src/**/*.test.tsx',
    '!src/**/*.test-utils.ts',
    '!src/**/*.test-utils.tsx',
    '!src/**/*.spec.ts',
    '!src/**/*.spec.tsx',
  ],
  outDir: 'dist',
  format: ['esm'],
  external: ['react', 'react-dom'],
  platform: 'neutral',
  injectStyle: false,
  dts: false,
  clean: !options.watch,
  bundle: false,
  splitting: false,
  treeshake: false,
  tsconfig: './tsconfig.build.json',
}));

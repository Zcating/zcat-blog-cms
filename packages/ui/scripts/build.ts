import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = fileURLToPath(new URL('..', import.meta.url));

function resolveModuleDir(moduleName: string) {
  let currentDir = packageDir;
  while (true) {
    const candidate = path.join(currentDir, 'node_modules', moduleName);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) {
      throw new Error(`cannot locate ${moduleName} from ${packageDir}`);
    }
    currentDir = parentDir;
  }
}

function resolveBin(moduleName: string, binName: string) {
  const moduleDir = resolveModuleDir(moduleName);
  const packageJsonPath = path.join(moduleDir, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as {
    bin?: string | Record<string, string>;
  };

  const bin =
    typeof packageJson.bin === 'string'
      ? packageJson.bin
      : packageJson.bin?.[binName];

  if (!bin) {
    throw new Error(`no ${binName} bin entry in ${packageJsonPath}`);
  }

  return path.join(moduleDir, bin);
}

function run(script: string, args: string[]) {
  return new Promise<number>((resolve) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd: packageDir,
      stdio: 'inherit',
    });
    child.on('exit', (code) => resolve(code ?? 1));
  });
}

const steps = [
  [resolveBin('tsup', 'tsup'), ['--config', 'tsup.config.ts']],
  [
    resolveBin('typescript', 'tsc'),
    [
      '-p',
      'tsconfig.build.json',
      '--emitDeclarationOnly',
      '--declaration',
      '--outDir',
      'dist',
    ],
  ],
  [resolveBin('tsx', 'tsx'), ['./scripts/check-package-boundary.ts']],
  [resolveBin('tsx', 'tsx'), ['./scripts/check-tree-shaking.ts']],
] as const;

for (const [script, args] of steps) {
  const code = await run(script, [...args]);
  if (code !== 0) {
    process.exit(code);
  }
}

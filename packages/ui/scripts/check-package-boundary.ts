import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type PackageJson = {
  main?: string;
  types?: string;
  exports?: unknown;
  sideEffects?: unknown;
};

const allowedExportKeys = new Set([
  '.',
  './index.css',
  './shadcn/ui/*',
  './shadcn/lib/utils',
  './shadcn/lib/*',
  './shadcn/hooks/*',
  './design/*',
  './utils',
]);

function collectExportTargets(value: unknown, targets: string[]) {
  if (typeof value === 'string') {
    if (value.startsWith('./')) {
      targets.push(value);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectExportTargets(item, targets);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) {
      collectExportTargets(item, targets);
    }
  }
}

function walkFiles(dir: string, extensions: Set<string>, files: string[]) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, extensions, files);
      continue;
    }
    if (extensions.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
}

function collectRelativeFiles(dir: string, files: string[]) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectRelativeFiles(fullPath, files);
      continue;
    }
    files.push(fullPath);
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function targetExists(packageDir: string, target: string) {
  const normalized = target.split(path.sep).join('/');
  if (!normalized.includes('*')) {
    return fs.existsSync(path.join(packageDir, target));
  }

  const segments = normalized.split('/');
  const wildcardIndex = segments.findIndex((segment) => segment.includes('*'));
  const scanRoot = path.join(packageDir, ...segments.slice(0, wildcardIndex));
  if (!fs.existsSync(scanRoot)) {
    return false;
  }

  const pattern = new RegExp(
    `^${normalized
      .replace(/^\.\//, '')
      .split('*')
      .map((part) => escapeRegExp(part))
      .join('[^/]*')}$`,
  );

  const files: string[] = [];
  collectRelativeFiles(scanRoot, files);
  return files.some((file) =>
    pattern.test(path.relative(packageDir, file).split(path.sep).join('/')),
  );
}

export function checkPackageBoundary(packageDir: string): string[] {
  const errors: string[] = [];
  const packageJsonPath = path.join(packageDir, 'package.json');

  if (!fs.existsSync(packageJsonPath)) {
    return [`missing package.json: ${packageJsonPath}`];
  }

  const packageJson = JSON.parse(
    fs.readFileSync(packageJsonPath, 'utf8'),
  ) as PackageJson;

  const targets = [packageJson.main, packageJson.types].filter(
    (target): target is string => typeof target === 'string',
  );
  collectExportTargets(packageJson.exports, targets);

  for (const target of new Set(targets)) {
    if (!targetExists(packageDir, target)) {
      errors.push(`missing build target: ${target}`);
    }
  }

  if (
    !packageJson.exports ||
    typeof packageJson.exports !== 'object' ||
    Array.isArray(packageJson.exports)
  ) {
    errors.push('exports must be an object');
  } else {
    for (const key of Object.keys(packageJson.exports)) {
      if (!allowedExportKeys.has(key)) {
        errors.push(`unexpected export subpath: ${key}`);
      }
    }
    for (const key of allowedExportKeys) {
      if (!(key in packageJson.exports)) {
        errors.push(`missing export subpath: ${key}`);
      }
    }
  }

  if (!Array.isArray(packageJson.sideEffects)) {
    errors.push('sideEffects must be an array of CSS patterns');
  } else if (packageJson.sideEffects.length === 0) {
    errors.push('sideEffects must list CSS patterns');
  } else {
    for (const item of packageJson.sideEffects) {
      if (typeof item !== 'string' || !item.endsWith('.css')) {
        errors.push(`sideEffects must only contain CSS: ${String(item)}`);
      }
    }
  }

  const srcDir = path.join(packageDir, 'src');
  if (!fs.existsSync(srcDir)) {
    errors.push('missing src directory');
  } else {
    const files: string[] = [];
    walkFiles(srcDir, new Set(['.ts', '.tsx', '.css']), files);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('@zcat/ui/')) {
        errors.push(
          `self reference in ${path.relative(packageDir, file)}: @zcat/ui/`,
        );
      }
    }
  }

  return errors;
}

export function runCheck(packageDir: string): number {
  const errors = checkPackageBoundary(packageDir);
  if (errors.length === 0) {
    return 0;
  }
  for (const error of errors) {
    console.error(`[package-boundary] ${error}`);
  }
  return 1;
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const packageDir = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.resolve(fileURLToPath(new URL('..', import.meta.url)));
  process.exit(runCheck(packageDir));
}

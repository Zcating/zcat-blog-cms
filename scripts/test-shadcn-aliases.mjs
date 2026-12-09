import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const packageDir = path.join(rootDir, 'packages', 'ui');
const srcDir = path.join(packageDir, 'src');

const EXTENSIONS = ['.ts', '.tsx', '.jsx', '.js', '.css'];

function stripJsonComments(text) {
  let result = '';
  let inString = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (inLineComment) {
      if (char === '\n') {
        inLineComment = false;
        result += char;
      }
      continue;
    }
    if (inBlockComment) {
      if (char === '*' && next === '/') {
        inBlockComment = false;
        index += 1;
      }
      continue;
    }
    if (inString) {
      result += char;
      if (char === '\\') {
        result += next ?? '';
        index += 1;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
      result += char;
      continue;
    }
    if (char === '/' && next === '/') {
      inLineComment = true;
      index += 1;
      continue;
    }
    if (char === '/' && next === '*') {
      inBlockComment = true;
      index += 1;
      continue;
    }
    result += char;
  }
  return result;
}

function readJson(file) {
  return JSON.parse(stripJsonComments(fs.readFileSync(file, 'utf8')));
}

function readTsConfig(file, seen = new Set()) {
  const resolved = path.resolve(file);
  if (seen.has(resolved)) {
    return { baseUrl: undefined, paths: {} };
  }
  seen.add(resolved);
  const raw = readJson(resolved);
  const compilerOptions = raw.compilerOptions ?? {};
  let baseUrl = compilerOptions.baseUrl;
  let paths = compilerOptions.paths ?? {};
  if (typeof raw.extends === 'string') {
    const parent = path.resolve(
      path.dirname(resolved),
      raw.extends.endsWith('.json') ? raw.extends : `${raw.extends}.json`,
    );
    if (fs.existsSync(parent)) {
      const inherited = readTsConfig(parent, seen);
      baseUrl = baseUrl ?? inherited.baseUrl;
      paths = { ...inherited.paths, ...paths };
    }
  }
  return { baseUrl, paths };
}

function resolveBaseUrl(baseUrl) {
  return baseUrl === undefined ? packageDir : path.resolve(packageDir, baseUrl);
}

function prefixLength(pattern) {
  return pattern.indexOf('*') === -1 ? pattern.length : pattern.indexOf('*');
}

function probe(candidate) {
  if (fs.existsSync(candidate)) {
    return candidate;
  }
  for (const extension of EXTENSIONS) {
    if (fs.existsSync(`${candidate}${extension}`)) {
      return `${candidate}${extension}`;
    }
  }
  for (const extension of EXTENSIONS) {
    const indexFile = path.join(candidate, `index${extension}`);
    if (fs.existsSync(indexFile)) {
      return indexFile;
    }
  }
  return null;
}

function importTarget(value) {
  if (typeof value === 'string') {
    return value;
  }
  if (value && typeof value === 'object') {
    for (const nested of Object.values(value)) {
      const target = importTarget(nested);
      if (target) {
        return target;
      }
    }
  }
  return null;
}

function resolvePackageImports(alias, imports) {
  const entries = Object.entries(imports ?? {}).filter(([key]) =>
    key.startsWith('#'),
  );
  for (const [key, value] of entries) {
    if (key === alias) {
      const target = importTarget(value);
      return target ? path.resolve(packageDir, target) : null;
    }
  }
  const wildcards = entries
    .filter(([key]) => key.includes('*'))
    .sort((a, b) => b[0].length - a[0].length);
  for (const [key, value] of wildcards) {
    const star = key.indexOf('*');
    const head = key.slice(0, star);
    const tail = key.slice(star + 1);
    if (!alias.startsWith(head) || !alias.endsWith(tail)) {
      continue;
    }
    const matched = alias.slice(head.length, alias.length - tail.length);
    const target = importTarget(value);
    if (!target) {
      return null;
    }
    return path.resolve(packageDir, target.replace('*', matched));
  }
  return null;
}

function resolveThroughPaths(alias, paths, baseUrl) {
  const patterns = Object.keys(paths).sort(
    (a, b) => prefixLength(b) - prefixLength(a),
  );
  for (const pattern of patterns) {
    const targets = paths[pattern];
    if (!Array.isArray(targets)) {
      continue;
    }
    const star = pattern.indexOf('*');
    if (star === -1) {
      if (pattern === alias) {
        return probeTargets(targets, baseUrl, '');
      }
      continue;
    }
    const head = pattern.slice(0, star);
    const tail = pattern.slice(star + 1);
    if (!alias.startsWith(head) || !alias.endsWith(tail)) {
      continue;
    }
    const matched = alias.slice(head.length, alias.length - tail.length);
    return probeTargets(targets, baseUrl, matched);
  }
  return null;
}

function probeTargets(targets, baseUrl, matched) {
  for (const target of targets) {
    const replaced = target.includes('*')
      ? target.replace('*', matched)
      : target;
    const resolved = probe(path.resolve(baseUrl, replaced));
    if (resolved) {
      return resolved;
    }
  }
  return null;
}

function isInside(directory, target) {
  const relative = path.relative(directory, target);
  return (
    relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
  );
}

function toPosix(target) {
  return target.split(path.sep).join('/');
}

function walkSourceFiles(dir, files = []) {
  if (!fs.existsSync(dir)) {
    return files;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, files);
      continue;
    }
    if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
}

const IMPORT_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

function lineNumberAt(content, index) {
  let line = 1;
  for (let position = 0; position < index; position += 1) {
    if (content[position] === '\n') {
      line += 1;
    }
  }
  return line;
}

function forbiddenImportReason(specifier) {
  if (specifier.startsWith('@/')) {
    return 'the package has no tsconfig "paths", so it cannot resolve';
  }
  if (specifier.includes('@zcat/ui/shadcn/')) {
    return 'it is a deep import of this package, which the package exports reject';
  }
  return null;
}

const packageJson = readJson(path.join(packageDir, 'package.json'));
const componentsJson = readJson(path.join(packageDir, 'components.json'));
const aliases = componentsJson.aliases ?? {};

const typecheckConfig = readTsConfig(path.join(packageDir, 'tsconfig.json'));
const typecheckBaseUrl = resolveBaseUrl(typecheckConfig.baseUrl);

const errors = [];

for (const [key, value] of Object.entries(packageJson.imports ?? {})) {
  if (!key.startsWith('#')) {
    errors.push(`package import "${key}" must start with "#"`);
    continue;
  }
  const target = importTarget(value);
  if (!target || !target.startsWith('./')) {
    errors.push(
      `package import "${key}" must point at a package-relative "./" target: ${target}`,
    );
    continue;
  }
  const resolved = path.resolve(packageDir, target);
  if (!isInside(srcDir, resolved)) {
    errors.push(
      `package import "${key}" resolves outside packages/ui/src: ${target}`,
    );
  }
}

for (const key of ['components', 'utils']) {
  if (typeof aliases[key] !== 'string' || aliases[key].length === 0) {
    errors.push(`alias "${key}" is missing`);
  }
}

for (const [key, alias] of Object.entries(aliases)) {
  if (typeof alias !== 'string' || alias.length === 0) {
    errors.push(`alias "${key}" must be a non-empty string`);
    continue;
  }
  if (
    path.isAbsolute(alias) ||
    /^[A-Za-z]:/.test(alias) ||
    alias.startsWith('/')
  ) {
    errors.push(`alias "${key}" is an absolute path: ${alias}`);
    continue;
  }
  if (alias.startsWith(`${packageJson.name}/`)) {
    errors.push(
      `alias "${key}" is a deep import of this package (${alias}); the package ` +
        `exports only "." and "./index.css", so it is rejected at build time`,
    );
    continue;
  }
  if (alias.split('/').includes('..')) {
    errors.push(`alias "${key}" escapes the package with "..": ${alias}`);
    continue;
  }

  const isPackageImport = alias.startsWith('#');
  const resolved = isPackageImport
    ? resolvePackageImports(alias, packageJson.imports)
    : resolveThroughPaths(alias, typecheckConfig.paths, typecheckBaseUrl);

  if (!resolved) {
    errors.push(
      isPackageImport
        ? `alias "${key}" is not declared in the package "imports" map, so the shadcn CLI cannot resolve it: ${alias}`
        : `alias "${key}" is not mapped by packages/ui/tsconfig.json paths, so the shadcn CLI cannot resolve it: ${alias}`,
    );
    continue;
  }
  if (!isInside(srcDir, resolved)) {
    errors.push(
      `alias "${key}" resolves outside packages/ui/src: ${alias} -> ${toPosix(path.relative(rootDir, resolved))}`,
    );
    continue;
  }
  if (!probe(resolved)) {
    errors.push(
      `alias "${key}" resolves to a path that does not exist: ${alias} -> ${toPosix(path.relative(rootDir, resolved))}`,
    );
  }
}

for (const file of walkSourceFiles(path.join(srcDir, 'shadcn'))) {
  const content = fs.readFileSync(file, 'utf8');
  for (const match of content.matchAll(IMPORT_SPECIFIER)) {
    const reason = forbiddenImportReason(match[1]);
    if (!reason) {
      continue;
    }
    errors.push(
      `${toPosix(path.relative(rootDir, file))}:${lineNumberAt(content, match.index)} imports ` +
        `"${match[1]}" but ${reason}`,
    );
  }
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`[shadcn-aliases] ${error}`);
  }
  process.exit(1);
}

console.log('shadcn aliases resolve inside packages/ui/src');

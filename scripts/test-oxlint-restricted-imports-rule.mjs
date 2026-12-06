import { spawnSync } from 'node:child_process';

const config = 'tools/oxlint/fixture-restricted-imports.oxlintrc.json';
const fixtures = 'tools/oxlint/fixtures/restricted-imports';
const ruleName = 'no-restricted-imports';
const barrelReport = `'@blog/features' import is restricted`;
const statsReport = `'@blog/features/layouts/statistics-api' import is restricted`;

function runOxlint(args) {
  const command = ['pnpm', 'exec', 'oxlint', ...args].join(' ');
  return spawnSync(command, {
    encoding: 'utf8',
    shell: true,
  });
}

function combinedOutput(result) {
  return `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
}

const rootFile = runOxlint(['-c', config, `${fixtures}/__root.tsx`]);
const rootOutput = combinedOutput(rootFile);
if (rootFile.status === 0) {
  console.error('Expected __root.tsx to be restricted, but oxlint exited 0.');
  console.error(rootOutput);
  process.exit(1);
}
if (!rootOutput.includes(barrelReport)) {
  console.error('Expected __root.tsx to report the @blog/features barrel.');
  console.error(rootOutput);
  process.exit(1);
}
if (!rootOutput.includes(statsReport)) {
  console.error(
    'Expected __root.tsx to report @blog/features/layouts/statistics-api.',
  );
  console.error(rootOutput);
  process.exit(1);
}

const otherRoute = runOxlint(['-c', config, `${fixtures}/other.tsx`]);
const otherOutput = combinedOutput(otherRoute);
if (otherRoute.status === 0) {
  console.error('Expected other.tsx to be restricted, but oxlint exited 0.');
  console.error(otherOutput);
  process.exit(1);
}
if (!otherOutput.includes(ruleName) || !otherOutput.includes(barrelReport)) {
  console.error('Expected other.tsx to report the @blog/features barrel.');
  console.error(otherOutput);
  process.exit(1);
}
if (otherOutput.includes(statsReport)) {
  console.error(
    'Expected other.tsx NOT to report statistics-api (it is only restricted on __root.tsx).',
  );
  console.error(otherOutput);
  process.exit(1);
}

const otherOk = runOxlint(['-c', config, `${fixtures}/other-ok.tsx`]);
if (otherOk.status !== 0) {
  console.error(
    'Expected other-ok.tsx to pass (statistics-api is only restricted on __root.tsx).',
  );
  console.error(combinedOutput(otherOk));
  process.exit(1);
}

console.log('oxlint restricted-imports override overlap fixtures passed');

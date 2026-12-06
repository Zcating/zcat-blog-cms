import { spawnSync } from 'node:child_process';

const config = 'tools/oxlint/fixture.oxlintrc.json';
const fixtures = 'tools/oxlint/fixtures';
const ruleName = 'top-level-create-server-fn';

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

const positiveFixtures = [
  'top-level.ts',
  'alias/top-level.ts',
  'namespace/top-level.ts',
  'foreign/other-libs.ts',
];

const negativeFixtures = [
  'nested.ts',
  'alias/nested.ts',
  'namespace/nested.ts',
];

for (const fixture of positiveFixtures) {
  const result = runOxlint(['-c', config, `${fixtures}/${fixture}`]);
  if (result.status !== 0) {
    console.error(`Expected ${fixture} to pass, but oxlint failed.`);
    console.error(combinedOutput(result));
    process.exit(1);
  }
}

for (const fixture of negativeFixtures) {
  const result = runOxlint(['-c', config, `${fixtures}/${fixture}`]);
  const output = combinedOutput(result);
  if (result.status === 0) {
    console.error(`Expected ${fixture} to fail, but oxlint exited 0.`);
    console.error(output);
    process.exit(1);
  }
  if (!output.includes(ruleName)) {
    console.error(`Expected ${fixture} failure output to mention ${ruleName}.`);
    console.error(output);
    process.exit(1);
  }
}

console.log('oxlint server fn rule fixtures passed');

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

const positive = runOxlint(['-c', config, `${fixtures}/top-level.ts`]);
if (positive.status !== 0) {
  console.error('Expected top-level fixture to pass, but oxlint failed.');
  console.error(combinedOutput(positive));
  process.exit(1);
}

const negative = runOxlint(['-c', config, fixtures]);
const negativeOutput = combinedOutput(negative);
if (negative.status === 0) {
  console.error('Expected nested fixtures to fail, but oxlint exited 0.');
  console.error(negativeOutput);
  process.exit(1);
}
if (!negativeOutput.includes(ruleName)) {
  console.error(`Expected failure output to mention ${ruleName}.`);
  console.error(negativeOutput);
  process.exit(1);
}

console.log('oxlint server fn rule fixtures passed');

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  JS_BUDGET_BYTES,
  evaluateReport,
  inspectOutput,
} from './check-tree-shaking';

function createOutput(files: Record<string, string>) {
  const outputDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'zcat-ui-tree-shaking-'),
  );
  for (const [name, content] of Object.entries(files)) {
    const filePath = path.join(outputDir, name);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
  }
  return outputDir;
}

function run(files: Record<string, string>) {
  const outputDir = createOutput(files);
  try {
    const report = inspectOutput(outputDir);
    return { report, errors: evaluateReport(report) };
  } finally {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
}

describe('check-tree-shaking', () => {
  it('passes a small js-only output', () => {
    const { report, errors } = run({
      'bundle.js': 'const cn = (...inputs) => inputs.join(" ");',
    });

    expect(report).toMatchObject({
      jsFiles: 1,
      cssFiles: 0,
      cssBytes: 0,
      forbidden: [],
    });
    expect(errors).toEqual([]);
  });

  it('fails when a heavy dependency reaches the bundle', () => {
    const { errors } = run({
      'bundle.js': 'import("mermaid").then(() => {});',
    });

    expect(errors).toContain(
      'forbidden dependency reached the consumer bundle: mermaid',
    );
  });

  it('fails when a forbidden identifier appears in a lazily loaded chunk', () => {
    const { errors } = run({
      'bundle.js': 'const cn = () => {};',
      'chunk-mermaid.js': 'const name = "katex";',
    });

    expect(errors).toContain(
      'forbidden dependency reached the consumer bundle: katex',
    );
  });

  it('fails when css output is not empty', () => {
    const { errors } = run({
      'bundle.js': 'const cn = () => {};',
      'bundle.css': '.katex{color:#000}',
    });

    expect(
      errors.some((error) => error.startsWith('css output must be empty')),
    ).toBe(true);
  });

  it('fails when js output exceeds the budget', () => {
    const { errors } = run({
      'bundle.js': 'x'.repeat(JS_BUDGET_BYTES + 1),
    });

    expect(errors.some((error) => error.includes('budget is'))).toBe(true);
  });
});

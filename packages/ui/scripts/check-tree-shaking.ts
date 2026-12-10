import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function resolvePackageDir() {
  try {
    return path.resolve(fileURLToPath(new URL('..', import.meta.url)));
  } catch {
    return process.cwd();
  }
}

function isMainModule() {
  try {
    return (
      process.argv[1] !== undefined &&
      path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
    );
  } catch {
    return false;
  }
}

export const JS_BUDGET_BYTES = 1024 * 1024;

export const FORBIDDEN_IDENTIFIERS = [
  'mermaid',
  'cytoscape',
  'katex',
  'react-syntax-highlighter',
  'rehype-katex',
  'remark-gfm',
  'remark-math',
];

export type TreeShakingReport = {
  jsFiles: number;
  jsBytes: number;
  cssFiles: number;
  cssBytes: number;
  forbidden: string[];
};

const jsExtensions = new Set(['.js', '.mjs', '.cjs']);
const cssExtensions = new Set(['.css']);

function collectFiles(dir: string, files: string[]) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, files);
      continue;
    }
    files.push(fullPath);
  }
}

export function inspectOutput(outputDir: string): TreeShakingReport {
  const files: string[] = [];
  if (fs.existsSync(outputDir)) {
    collectFiles(outputDir, files);
  }

  let jsFiles = 0;
  let jsBytes = 0;
  let cssFiles = 0;
  let cssBytes = 0;
  const contents: string[] = [];

  for (const file of files) {
    const extension = path.extname(file);
    const size = fs.statSync(file).size;
    if (jsExtensions.has(extension)) {
      jsFiles += 1;
      jsBytes += size;
      contents.push(fs.readFileSync(file, 'utf8'));
      continue;
    }
    if (cssExtensions.has(extension)) {
      cssFiles += 1;
      cssBytes += size;
    }
  }

  const bundleText = contents.join('\n');
  const forbidden = FORBIDDEN_IDENTIFIERS.filter((identifier) =>
    bundleText.includes(identifier),
  );

  return { jsFiles, jsBytes, cssFiles, cssBytes, forbidden };
}

export function evaluateReport(report: TreeShakingReport): string[] {
  const errors: string[] = [];

  for (const identifier of report.forbidden) {
    errors.push(
      `forbidden dependency reached the consumer bundle: ${identifier}`,
    );
  }
  if (report.cssBytes !== 0) {
    errors.push(
      `css output must be empty, got ${report.cssBytes} B in ${report.cssFiles} file(s)`,
    );
  }
  if (report.jsBytes > JS_BUDGET_BYTES) {
    errors.push(
      `js output is ${report.jsBytes} B, budget is ${JS_BUDGET_BYTES} B`,
    );
  }

  return errors;
}

export function formatReport(report: TreeShakingReport) {
  return `js ${report.jsFiles} file(s) / ${report.jsBytes} B, css ${report.cssFiles} file(s) / ${report.cssBytes} B, forbidden ${report.forbidden.length}`;
}

const consumerSource = `import { cn } from '@zcat/ui';
globalThis.__zcatUiTreeShakingProbe = cn('tree-shaking');
`;

async function bundleConsumer(workDir: string) {
  const { build } = await import('vite');
  const entry = path.join(workDir, 'consumer.mjs');
  const outDir = path.join(workDir, 'dist');

  fs.writeFileSync(entry, consumerSource);

  await build({
    configFile: false,
    root: workDir,
    publicDir: false,
    logLevel: 'silent',
    build: {
      outDir,
      emptyOutDir: true,
      minify: false,
      lib: {
        entry,
        formats: ['es'],
        fileName: 'bundle',
      },
      rollupOptions: {
        output: {
          entryFileNames: 'bundle.js',
          chunkFileNames: '[name].js',
          assetFileNames: '[name][extname]',
        },
      },
    },
  });

  return outDir;
}

export async function checkTreeShaking(packageDirectory = resolvePackageDir()) {
  const workDir = fs.mkdtempSync(
    path.join(packageDirectory, '.tree-shaking-check-'),
  );

  try {
    const outDir = await bundleConsumer(workDir);
    const report = inspectOutput(outDir);

    console.log(`[tree-shaking] ${formatReport(report)}`);

    const errors = evaluateReport(report);
    if (errors.length === 0) {
      return 0;
    }
    for (const error of errors) {
      console.error(`[tree-shaking] ${error}`);
    }
    return 1;
  } catch (error) {
    console.error(`[tree-shaking] ${String(error)}`);
    return 1;
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

const isMain = isMainModule();

if (isMain) {
  process.exit(await checkTreeShaking());
}

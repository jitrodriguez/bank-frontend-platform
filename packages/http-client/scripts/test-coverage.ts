import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import process from 'node:process';
import { startVitest } from 'vitest/node';
import { verifyCoverage } from './coverage.ts';

const directory = mkdtempSync(join(tmpdir(), 'bank-http-coverage-'));
try {
  const runner = await startVitest('test', [], {
    watch: false,
    coverage: { enabled: true, reportsDirectory: directory },
  });
  try {
    if (!process.exitCode) {
      const modules = runner.state.getTestModules();
      for (const group of ['test', 'test/integration', 'test/quality']) {
        const executed = modules.some(
          (file) =>
            dirname(file.moduleId) === resolve(group) &&
            !file.children.allTests('passed').next().done,
        );
        if (!executed)
          throw new Error('Suite sin pruebas ejecutadas: ' + group);
      }
      const files = readdirSync('dist', {
        recursive: true,
        withFileTypes: true,
      })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
        .map((entry) => join(entry.parentPath, entry.name));
      verifyCoverage(files, readFileSync(join(directory, 'lcov.info'), 'utf8'));
    }
  } finally {
    await runner.close();
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}

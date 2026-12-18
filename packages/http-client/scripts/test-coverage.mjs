import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { minimum, verifyCoverage } from './coverage.mjs';

const directory = mkdtempSync(join(tmpdir(), 'bank-http-coverage-'));
try {
  const report = join(directory, 'coverage.info');
  const result = spawnSync(
    process.execPath,
    [
      '--experimental-strip-types',
      '--experimental-test-coverage',
      '--test-coverage-include=dist/**/*.js',
      '--test-coverage-lines=' + minimum,
      '--test-coverage-branches=' + minimum,
      '--test-coverage-functions=' + minimum,
      '--test-reporter=spec',
      '--test-reporter-destination=stdout',
      '--test-reporter=lcov',
      '--test-reporter-destination=' + report,
      '--test',
      'test/*.test.mjs',
      'test/integration/*.test.mjs',
      'test/quality/*.test.mjs',
    ],
    { stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = result.status ?? 1;
  const files = readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => join(entry.parentPath, entry.name));
  verifyCoverage(files, readFileSync(report, 'utf8'));
} finally {
  rmSync(directory, { recursive: true, force: true });
}

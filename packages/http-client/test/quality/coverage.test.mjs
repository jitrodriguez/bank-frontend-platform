import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyCoverage } from '../../scripts/coverage.mjs';

const file = 'dist/nested/sample.js';
const sample = `TN:
SF:${file}
FNF:20
FNH:19
BRF:20
BRH:19
LF:20
LH:19
end_of_record
`;

test('[005 AC-07] admite 95 % exacto y compara totales del paquete', () => {
  verifyCoverage([file], sample);
  const second = 'dist/second.js';
  verifyCoverage(
    [file, second],
    sample.replace('LH:19', 'LH:18') +
      sample.replace(file, second).replace('LH:19', 'LH:20'),
  );
});

for (const [counter, name] of [
  ['LH', 'lines'],
  ['BRH', 'branches'],
  ['FNH', 'functions'],
]) {
  test('[005 AC-07] rechaza ' + name + ' por debajo del 95 %', () => {
    const low = sample
      .replaceAll(':19', ':20')
      .replace(counter + ':20', counter + ':18');
    assert.throws(
      () => verifyCoverage([file], low),
      new RegExp(name + ': 90%.*95%'),
    );
  });
}

test('[005 AC-07] rechaza inventario o informe incompleto', () => {
  assert.throws(() => verifyCoverage([], sample), /No hay módulos/);
  for (const report of [undefined, '', '  '])
    assert.throws(() => verifyCoverage([file], report), /ausente o vacío/);
  assert.throws(
    () => verifyCoverage([file], sample.split('end_of_record')[0]),
    /truncado/,
  );
  assert.throws(
    () => verifyCoverage([file], sample.replace('LH:19', '')),
    /incompletos/,
  );
  assert.throws(() => verifyCoverage([file], sample + sample), /duplicado/);
  assert.throws(
    () => verifyCoverage([file], sample.replace(file, 'other.js')),
    /inesperado/,
  );
  assert.throws(
    () =>
      verifyCoverage(
        [file, 'dist/missing.js'],
        sample.replaceAll(':19', ':20'),
      ),
    /Sin cobertura registrada: .*missing.js/,
  );
});

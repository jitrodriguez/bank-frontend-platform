import { resolve } from 'node:path';

export const minimum = 95;
const metrics = { lines: 'L', branches: 'BR', functions: 'FN' } as const;

// Compare LCOV with the package inventory
// before accepting the aggregate percentages, including nested modules.
export function verifyCoverage(files: string[], report: string | undefined) {
  if (!files.length) throw new Error('No hay módulos JavaScript en dist');
  if (!report?.trim()) throw new Error('Informe LCOV ausente o vacío');
  const missing = new Set(files.map((file) => resolve(file)));
  const totals = { LF: 0, LH: 0, BRF: 0, BRH: 0, FNF: 0, FNH: 0 };
  let current: string | undefined;
  let counts: Record<string, number> = {};
  for (const line of report.split(/\r?\n/)) {
    if (line.startsWith('SF:')) {
      if (current) throw new Error('Registro LCOV truncado: ' + current);
      current = line.slice(3);
      if (!missing.delete(resolve(current)))
        throw new Error('Módulo inesperado o duplicado: ' + current);
      counts = {};
    } else if (line === 'end_of_record') {
      if (!current) throw new Error('Registro LCOV sin módulo');
      for (const prefix of Object.values(metrics)) {
        const found = counts[`${prefix}F`];
        const hit = counts[`${prefix}H`];
        if (
          found === undefined ||
          hit === undefined ||
          hit > found ||
          (prefix === 'L' && !found)
        )
          throw new Error(
            'Contadores LCOV incompletos o inválidos: ' + current,
          );
        totals[`${prefix}F`] += found;
        totals[`${prefix}H`] += hit;
      }
      current = undefined;
    } else if (/^(L|BR|FN)[FH]:/.test(line)) {
      const [key = '', value] = line.split(':');
      if (
        !current ||
        key in counts ||
        !/^(L|BR|FN)[FH]:\d+$/.test(line) ||
        !Number.isSafeInteger(Number(value))
      )
        throw new Error('Contador LCOV inválido: ' + line);
      counts[key] = Number(value);
    }
  }
  if (current) throw new Error('Registro LCOV truncado: ' + current);
  if (missing.size)
    throw new Error('Sin cobertura registrada: ' + [...missing].join(', '));

  // Compare counts before rounding the percentages displayed by Vitest.
  for (const [name, prefix] of Object.entries(metrics)) {
    const hits = totals[`${prefix}H`];
    const total = totals[`${prefix}F`];
    if (hits * 100 < minimum * total)
      throw new Error(
        `${name}: ${(100 * hits) / total}% (${hits}/${total}), mínimo ${minimum}%`,
      );
  }
}

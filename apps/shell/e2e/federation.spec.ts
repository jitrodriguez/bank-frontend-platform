import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from './bank';

const vue = 'http://127.0.0.1:5175';
const api = 'http://127.0.0.1:3001/api';
const list = api + '/movements';
const account = api + '/accounts/acc-1';
const success = 'Movimiento registrado correctamente.';
const row = (page: Page, id: string) =>
  page.locator('a[href="/movimientos/' + id + '"]');

async function expectDaily(page: Page) {
  await expect(page.getByRole('article')).toContainText('S/ 1,250.00');
  await expect(row(page, 'mov-2')).toContainText('Mercado');
  await expect(row(page, 'mov-1')).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveCount(1);
  await expect(page.getByRole('searchbox')).toBeVisible();
}

test('[AC-04] T-09 · cuenta y filas filtradas con ambos remotos, recarga y otra pestaña', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Cuenta diaria/ }).click();
  await expectDaily(page);
  await page.route(
    vue + '/remoteEntry.js',
    async (route) => {
      await expect(page.getByRole('article')).toContainText('S/ 1,250.00');
      await route.continue();
    },
    { times: 1 },
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expectDaily(page);
  const other = await context.newPage();
  await other.setViewportSize({ width: 360, height: 800 });
  await other.route('http://127.0.0.1:5174/remoteEntry.js', async (route) => {
    await expect(row(other, 'mov-2')).toBeVisible();
    await route.continue();
  });
  await other.goto('/cuentas/acc-1', { waitUntil: 'domcontentloaded' });
  await expectDaily(other);
  expect(
    await other.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test('[AC-05] [AC-15] T-10 T-13 · detalle Vue, historial y 404 de recurso', async ({
  page,
}) => {
  await page.goto('/cuentas/acc-2');
  await expect(row(page, 'mov-1')).toContainText('Depósito');
  await expect(row(page, 'mov-2')).toHaveCount(0);
  await row(page, 'mov-1').click();
  await expect(page).toHaveURL(/\/movimientos\/mov-1$/);
  await expect(page.getByRole('article')).toContainText('Depósito');
  await page.goBack();
  await expect(page).toHaveURL(/\/cuentas\/acc-2$/);
  await expect(row(page, 'mov-1')).toBeVisible();
  await page.goForward();
  await page.reload();
  await expect(page.getByRole('article')).toContainText('mov-1');
  await page.goto('/movimientos/no-existe');
  await expect(page.getByRole('alert')).toHaveText(
    'Este movimiento no existe.',
  );
  await expect(page.getByRole('article')).toHaveCount(0);
  await page.getByRole('navigation').getByText('Movimientos').click();
  await expect(row(page, 'mov-2')).toBeVisible();
  await expect(row(page, 'mov-1')).toBeVisible();
});

for (const part of ['remoteEntry.js', 'assets/index-*.js']) {
  test(
    '[AC-08] T-08 · recuperar Vue sin remontar React tras fallo de ' + part,
    async ({ page }) => {
      let reads = 0;
      page.on('request', (req) => {
        if (req.url() === account) reads++;
      });
      await page.route(vue + '/' + part, (route) => route.abort(), {
        times: 1,
      });
      await page.goto('/cuentas/acc-1');
      const balance = page.getByText('S/ 1,250.00', { exact: true });
      await expect(balance).toBeVisible();
      const node = await balance.elementHandle();
      await expect(page.getByRole('alert')).toHaveText(
        'No pudimos cargar Movimientos.',
      );
      await page.getByRole('button', { name: 'Reintentar' }).click();
      await expectDaily(page);
      expect(await node.evaluate((el) => el.isConnected)).toBe(true);
      expect(reads).toBe(1);
    },
  );
}

for (const error of [false, true]) {
  test(
    '[AC-09] T-11 · lectura demorada de Vue con ' +
      (error ? 'error recuperable' : 'lista vacía'),
    async ({ page }) => {
      const calls: string[] = [];
      page.on('request', (req) => {
        if ([account, list, vue + '/remoteEntry.js'].includes(req.url()))
          calls.push(req.url());
      });
      await page.route(
        list,
        (route) =>
          route.continue({
            url: list + '?delay=750&' + (error ? 'error' : 'empty') + '=true',
          }),
        { times: 1 },
      );
      await page.goto('/cuentas/acc-1');
      await expect(page.getByText('Cargando movimientos…')).toBeVisible();
      await expect(page.getByRole('article')).toContainText('S/ 1,250.00');
      if (error) {
        await expect(page.getByRole('alert')).toHaveText(
          'No pudimos cargar la información.',
        );
        await page.getByRole('button', { name: 'Reintentar' }).click();
        await expectDaily(page);
      } else
        await expect(page.getByText('Aún no hay movimientos.')).toBeVisible();
      expect(calls.sort()).toEqual(
        [
          account,
          vue + '/remoteEntry.js',
          list,
          ...(error ? [list] : []),
        ].sort(),
      );
    },
  );
}

for (const target of [api + '/accounts/no-existe', list]) {
  test(
    '[AC-10] T-12 · sin filas ajenas al faltar cuenta, demora en ' + target,
    async ({ page }) => {
      await page.goto('/cuentas/acc-1');
      await expectDaily(page);

      await page.route(target, (route) =>
        route.continue({ url: target + '?delay=300' }),
      );
      await page.goto('/cuentas/no-existe');
      await expect(page.getByText('Esta cuenta no existe.')).toBeVisible();
      await expect(page.getByText('Aún no hay movimientos.')).toBeVisible();
      await expect(page.getByRole('article')).toHaveCount(0);
      await expect(page.locator('a[href^="/movimientos/"]')).toHaveCount(0);
    },
  );
}

async function submit(page: Page) {
  await page.getByRole('link', { name: /Registrar/ }).click();
  await page.getByRole('combobox').selectOption('acc-1');
  await page.getByLabel('Cargo').check();
  await page.getByPlaceholder('0.00').fill('5.50');
  await page.getByLabel('Concepto').fill('Café 004');
  await page.getByRole('button', { name: 'Registrar movimiento' }).dblclick();
}

for (const scenario of ['éxito', 'error de saldo', 'error de registro']) {
  test(
    '[AC-06] [AC-07] T-14 T-15 · doble clic desde Vue con ' + scenario,
    async ({ page }) => {
      await page.goto('/movimientos');
      await expect(row(page, 'mov-1')).toBeVisible();
      const calls: string[] = [];
      page.on('request', (req) => {
        if ([list, account].includes(req.url()))
          calls.push(req.method() + ' ' + req.url());
      });
      await page.route(
        list,
        (route) =>
          route.continue({
            url:
              list + '?delay=400&error=' + (scenario === 'error de registro'),
          }),
        { times: 1 },
      );
      if (scenario === 'error de saldo')
        await page.route(
          account,
          (route) => route.continue({ url: account + '?error=true' }),
          { times: 1 },
        );
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            r.request().method() === 'POST' &&
            new URL(r.url()).pathname === '/api/movements',
        ),
        submit(page),
      ]);
      if (scenario === 'error de registro') {
        expect(response.status()).toBe(500);
        await expect(page.getByRole('alert')).toContainText(
          'No pudimos confirmar',
        );
        await expect(page).toHaveURL(/\/movimientos\/nuevo$/);
        await expect(page.getByText(success)).toHaveCount(0);
        expect(calls).toEqual(['POST ' + list]);
        return;
      }
      await expect(page).toHaveURL(/\/cuentas\/acc-1$/);
      await expect(page.getByText(success)).toBeVisible();
      if (scenario === 'error de saldo')
        await page.getByRole('button', { name: 'Reintentar' }).click();
      await expect(page.getByRole('article')).toContainText('S/ 1,244.50');
      await expect(page.getByText(success)).toBeVisible();
      expect(response.status()).toBe(201);
      const item = row(page, (await response.json()).id);
      await expect(item).toContainText('Café 004');
      await expect(item).toHaveCount(1);
      expect(calls.sort()).toEqual(
        [
          'POST ' + list,
          'GET ' + list,
          'GET ' + account,
          ...(scenario === 'error de saldo' ? ['GET ' + account] : []),
        ].sort(),
      );
      await page.reload();
      await expect(item).toHaveCount(1);
      expect(calls.filter((c) => c.startsWith('POST'))).toHaveLength(1);
    },
  );
}

test('[AC-02] [AC-16] T-06 T-16 · Vue autónomo consulta y registra sin Shell ni React', async ({
  page,
}) => {
  const unexpected: string[] = [];
  let writes = 0;
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (!url.startsWith(vue + '/') && !url.startsWith(api + '/')) {
      unexpected.push(url);
      return route.abort();
    }
    if (route.request().method() === 'POST') writes++;
    return route.continue();
  });
  await page.goto(vue + '/movimientos');
  await row(page, 'mov-1').click();
  await expect(page.getByRole('article')).toContainText('Depósito');
  await page.goBack();
  await submit(page);
  await expect(page.getByText(success)).toBeVisible();
  await expect(page).toHaveURL(vue + '/movimientos');
  await expect(page.getByRole('link', { name: /Café 004/ })).toHaveCount(1);
  expect(writes).toBe(1);
  expect(unexpected).toEqual([]);
});

test('[AC-13] T-17 · actualización externa solo al recargar', async ({
  page,
  request,
  context,
}) => {
  await page.clock.install();
  const reads: string[] = [];
  page.on('request', (req) => {
    if (req.url().startsWith(api + '/'))
      reads.push(req.method() + ' ' + req.url());
  });
  await page.goto('/cuentas/acc-1');
  const balance = page.getByRole('article');
  await expect(balance).toContainText('S/ 1,250.00');
  await expect(row(page, 'mov-2')).toBeVisible();
  reads.length = 0;
  const other = await context.newPage();
  const response = await request.post(api + '/movements', {
    data: {
      accountId: 'acc-1',
      type: 'debit',
      amountCents: 550,
      concept: 'Café 004',
    },
  });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  await page.clock.fastForward(60000);
  await page.bringToFront();
  await other.close();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(balance).toContainText('S/ 1,250.00');
  await expect(row(page, 'mov-2')).toBeVisible();
  await expect(row(page, id)).toHaveCount(0);
  expect(reads).toEqual([]);
  await page.reload();
  await expect(balance).toContainText('S/ 1,244.50');
  await expect(row(page, id)).toBeVisible();
  expect(reads.sort()).toEqual([
    'GET ' + api + '/accounts/acc-1',
    'GET ' + api + '/movements',
  ]);
});

function fingerprint(dir: string) {
  const hash = createHash('sha256');
  for (const file of readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (file.isFile())
      hash
        .update(file.name)
        .update(readFileSync(join(file.parentPath, file.name)));
  }
  return hash.digest('hex');
}

test('[AC-03] T-07 · segunda compilación de Vue en el mismo origen', async ({
  page,
  browser,
}, info) => {
  const fixed = () => [
    fingerprint('dist'),
    fingerprint('../mfe-accounts/dist'),
  ];
  const before = fixed();
  await page.goto('/cuentas/acc-1');
  await expectDaily(page);

  // La nueva distribución cambia el directorio de fragmentos. Solo se sustituye Vue.
  const dir = info.outputPath('dist');
  execFileSync('pnpm', [
    '--filter',
    '@bank/mfe-movements',
    'exec',
    'vite',
    'build',
    '--outDir',
    dir,
    '--assetsDir',
    'release-b',
  ]);
  const next = await browser.newPage();
  try {
    const files: string[] = [];
    await next.route(vue + '/**', (route) => {
      const file = new URL(route.request().url()).pathname.slice(1);
      files.push(file);
      return route.fulfill({
        path: join(dir, file),
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    });
    await next.goto(page.url());
    await expectDaily(next);
    expect(files).toContain('remoteEntry.js');
    expect(
      files.some(
        (file) => file.startsWith('release-b/') && file.endsWith('.js'),
      ),
    ).toBe(true);
    expect(fixed()).toEqual(before);
  } finally {
    await next.close();
  }
});

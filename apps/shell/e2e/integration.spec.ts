import { test, expect } from '@playwright/test';

test('[AC-01] T-01 · menú y reintento sin servidores remotos', async ({
  page,
}) => {
  const attempts: string[] = [];
  await page.route('**/remoteEntry.js*', (route) => {
    attempts.push(new URL(route.request().url()).port);
    return route.abort();
  });
  await page.goto('/');
  await expect(page).toHaveURL(/\/cuentas$/);
  const retry = page.getByRole('button', { name: 'Reintentar' });
  await expect(retry).toBeVisible();
  expect(attempts).toEqual(['5174']);
  await retry.click();
  await expect.poll(() => attempts.length).toBe(2);
  await expect(retry).toBeVisible();
  await page.getByRole('link', { name: 'Movimientos' }).click();
  await expect(page).toHaveURL(/\/movimientos$/);
  await expect(retry).toBeVisible();
  expect(attempts).toEqual(['5174', '5174', '5175']);
  await page.goBack();
  await expect(page).toHaveURL(/\/cuentas$/);
  await expect(retry).toBeVisible();
});

test('[AC-14] T-05 · desde 404 se puede navegar aunque falte la configuración', async ({
  page,
}) => {
  await page.route('**/remotes.json', (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto('/ruta-inexistente');
  await expect(page.getByRole('heading', { name: /404/ })).toBeVisible();
  for (const name of ['Cuentas', 'Movimientos']) {
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('region', { name })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Reintentar' }),
    ).toBeVisible();
  }
});

// El runtime real consume estos contenedores ESM solo dentro del navegador de prueba.
function entry(label: string) {
  return `
 export function init() {}
 export function get(key) {
   if (key !== './mount') throw Error(key);
   return () => ({
     contractVersion: 1,
     mount(node, context) {
       node.textContent = '${label} ' + context.accountId;
       return () => node.replaceChildren();
     }
   });
 }`;
}

test('[AC-08] T-08 · recupera un remoto ESM simulado sin sustituir el panel sano', async ({
  page,
}) => {
  let available = false;
  let loaded = 0;
  await page.route('**/remoteEntry.js*', (route) => {
    const accounts = new URL(route.request().url()).port === '5174';
    if (!accounts && !available) return route.abort();
    if (accounts) loaded++;
    return route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: entry(accounts ? 'Saldo' : 'Lista'),
    });
  });
  await page.goto('/cuentas/acc-1');
  const balance = page.getByText('Saldo acc-1', { exact: true });
  await expect(balance).toBeVisible();
  const node = await balance.elementHandle();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  available = true;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText('Lista acc-1', { exact: true })).toBeVisible();
  expect(loaded).toBe(1);
  expect(await node.evaluate((el) => el.isConnected)).toBe(true);
});

test('[AC-04] T-09 · conserva la referencia al recargar y valida cada origen por separado', async ({
  page,
}) => {
  let fixed = false;
  await page.route('**/remotes.json', (route) =>
    route.fulfill({
      json: {
        accounts: 'http://127.0.0.1:5174/remoteEntry.js',
        movements: fixed
          ? 'http://127.0.0.1:5175/remoteEntry.js'
          : 'dirección inválida',
      },
    }),
  );
  await page.route('**/remoteEntry.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: entry(
        new URL(route.request().url()).port === '5174' ? 'Cuenta' : 'Lista',
      ),
    }),
  );
  await page.goto('/cuentas/acc-2');
  const balance = page.getByText('Cuenta acc-2', { exact: true });
  const list = page.getByText('Lista acc-2', { exact: true });
  await expect(balance).toBeVisible();
  await expect(page.getByRole('alert')).toBeVisible();
  fixed = true;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(list).toBeVisible();
  await page.reload();
  await expect(balance).toBeVisible();
  await expect(list).toBeVisible();
});

test('[AC-01] T-01 · indicador local mientras se descargan los dos paneles', async ({
  page,
}) => {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/remoteEntry.js*', async (route) => {
    await ready;
    await route.fulfill({
      contentType: 'text/javascript',
      body: entry('Listo'),
    });
  });
  await page.goto('/cuentas/acc-1', { waitUntil: 'domcontentloaded' });
  const loaders = page.locator('.shell-loading');
  try {
    await expect(loaders).toHaveText([
      'Cargando cuenta…',
      'Cargando movimientos…',
    ]);
    for (const loader of await loaders.all()) {
      const symbol = loader.locator('span');
      await expect(symbol).toBeVisible();
      await expect(symbol).toHaveCSS('background-image', /^url/);
    }
    const ring = loaders.first().locator('span');
    const animation = () =>
      ring.evaluate((el) => getComputedStyle(el, '::before').animationName);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect.poll(animation).toBe('shell-spin');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(animation).toBe('none');
  } finally {
    release();
  }
  await expect(loaders).toHaveCount(0);
  await expect(page.getByText('Listo acc-1')).toHaveCount(2);
});

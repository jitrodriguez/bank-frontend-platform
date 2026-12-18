import { test, expect, type Page } from './bank';

const accounts = 'http://127.0.0.1:5174';
const api = 'http://127.0.0.1:3001/api';

// Contenedor ESM de prueba. Solo se sirve desde la ruta interceptada de Movimientos.
const movements = `
export function init() {}
export function get(key) {
  if (key !== './mount') throw Error(key);
  return () => ({
    contractVersion: 1,
    mount(node, {accountId,signal,registered,pathname}) {
      if (pathname==='/movimientos/nuevo') {
        const button=document.createElement('button');
        button.textContent='Registrar débito de prueba';
        button.onclick=async()=>{
          button.disabled=true;
          const result=await fetch('${api}/movements',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({accountId:'acc-1',amountCents:550,concept:'Café 004',type:'debit'})
          });
          if(result.status===201) registered((await result.json()).accountId);
          else node.textContent='Registro fallido';
        };
        node.append(button);
      }
      if(accountId) {
        fetch('${api}/movements',{signal})
          .then(response=>response.json())
          .then(items=>{
            if(signal.aborted) return;
            node.textContent=items.filter(item=>item.accountId===accountId)
              .map(item=>item.id).join(', ') || 'Sin movimientos';
          })
          .catch(()=>{ if (!signal.aborted) node.textContent='Error de prueba'; });
      }
      return () => node.replaceChildren();
    }
  });
}`;

async function simulateMovements(page: Page, failFirst = false) {
  await page.route('http://127.0.0.1:5175/remoteEntry.js*', (route) => {
    if (failFirst) {
      failFirst = false;
      return route.abort();
    }
    return route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: movements,
    });
  });
}

test('[AC-02] T-06 · React autónomo sin consumir remotos', async ({ page }) => {
  const other: string[] = [];
  page.on('request', (req) => {
    if (['5173', '5175'].includes(new URL(req.url()).port))
      other.push(req.url());
  });
  await page.route(
    api + '/accounts/acc-1',
    (route) =>
      route.continue({ url: api + '/accounts/acc-1?delay=750&error=true' }),
    { times: 1 },
  );
  await page.goto(accounts + '/cuentas');
  await page.getByRole('link', { name: /Cuenta diaria/ }).click();
  await expect(page.getByText('Cargando cuenta…')).toBeVisible();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText('S/ 1,250.00')).toBeVisible();
  await page.getByText('Volver a mis cuentas').click();
  await page.getByRole('link', { name: /Ahorros/ }).click();
  await expect(page.getByText('US$ 850.00')).toBeVisible();
  await page.getByText('Volver a mis cuentas').click();
  await expect(
    page.getByRole('heading', { name: 'Mis cuentas' }),
  ).toBeVisible();
  expect(other).toEqual([]);
});

for (const width of [360, 1280]) {
  test(
    '[AC-04] T-09 · React federado y referencia en ambos paneles a ' +
      width +
      ' px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await simulateMovements(page);
      const remote = page.waitForResponse(accounts + '/remoteEntry.js');
      await page.goto('/');
      await expect(
        page.getByRole('heading', { name: 'Mis cuentas' }),
      ).toBeVisible();
      expect((await remote).ok()).toBeTruthy();
      await expect(page.getByRole('region', { name: 'Cuentas' })).toHaveCount(
        1,
      );
      await expect(page.getByRole('banner')).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.getByRole('link', { name: /Cuenta diaria/ }).click();
      await expect(page).toHaveURL(/\/cuentas\/acc-1$/);
      const balance = page.getByText('S/ 1,250.00', { exact: true });
      const list = page.getByRole('region', { name: 'Movimientos' });
      await expect(balance).toBeVisible();
      await expect(list.getByText('mov-2', { exact: true })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.reload();
      await expect(balance).toBeVisible();
      await expect(list.getByText('mov-2', { exact: true })).toBeVisible();
      await page.getByText('Volver a mis cuentas').click();
      await expect(page.getByRole('link', { name: /Ahorros/ })).toBeVisible();
      await expect(list).toHaveCount(0);
      await page.goBack();
      await expect(balance).toBeVisible();
      await page.goForward();
      await expect(
        page.getByRole('heading', { name: 'Mis cuentas' }),
      ).toBeVisible();
    },
  );
}

test('[AC-08] T-08 · reintentar Movimientos mantiene saldo oculto, nodo React y única consulta', async ({
  page,
}) => {
  await simulateMovements(page, true);
  let gets = 0;
  page.on('request', (req) => {
    if (req.url() === api + '/accounts/acc-1') gets++;
  });
  await page.goto('/cuentas/acc-1');
  const balance = page.getByRole('article');
  await expect(balance).toContainText('S/ 1,250.00');
  const node = await balance.elementHandle();
  await page.getByRole('button', { name: 'Ocultar saldo' }).click();
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText('mov-2', { exact: true })).toBeVisible();
  await expect(balance).toContainText('••••••');
  expect(await node.evaluate((el) => el.isConnected)).toBe(true);
  expect(gets).toBe(1);
});

test('[AC-10] T-12 · una cuenta inexistente no conserva el detalle anterior', async ({
  page,
}) => {
  await simulateMovements(page);
  await page.goto('/cuentas/acc-1');
  await expect(page.getByRole('article')).toBeVisible();
  await expect(page.getByText('mov-2')).toBeVisible();
  await page.goto('/cuentas/no-existe');
  await expect(page.getByRole('alert')).toHaveText('Esta cuenta no existe.');
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByText('Sin movimientos')).toBeVisible();
  await expect(page.getByText(/mov-[12]/)).toHaveCount(0);
});
for (const part of ['remoteEntry.js', 'assets/index-*.js']) {
  test(
    '[AC-08] T-08 · recuperar Cuentas tras fallo de ' + part,
    async ({ page }) => {
      await simulateMovements(page);
      await page.route(accounts + '/' + part, (route) => route.abort(), {
        times: 1,
      });
      await page.goto('/cuentas/acc-1');
      const movement = page.getByText('mov-2', { exact: true });
      await expect(movement).toBeVisible();
      const node = await movement.elementHandle();
      await page
        .getByRole('region', { name: 'Cuentas' })
        .getByRole('button', { name: 'Reintentar' })
        .click();
      await expect(page.getByRole('article')).toContainText('S/ 1,250.00');
      expect(await node.evaluate((el) => el.isConnected)).toBe(true);
    },
  );
}

test('[AC-09] T-11 · reintentar una lectura de React no recarga los módulos', async ({
  page,
}) => {
  await simulateMovements(page);
  const calls: string[] = [];
  page.on('request', (req) => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith('/api/') || path.endsWith('/remoteEntry.js'))
      calls.push(path);
  });
  await page.route(
    api + '/accounts/acc-1',
    (route) => route.continue({ url: api + '/accounts/acc-1?error=true' }),
    { times: 1 },
  );
  await page.goto('/cuentas/acc-1');
  await expect(page.getByText('mov-2', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText(
    'No pudimos cargar la cuenta',
  );
  calls.length = 0;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('article')).toContainText('S/ 1,250.00');
  expect(calls).toEqual(['/api/accounts/acc-1']);
});

for (const failRead of [false, true]) {
  test(
    '[AC-06] [AC-07] T-14 T-15 · registro simulado y saldo React, fallo de lectura: ' +
      failRead,
    async ({ page }) => {
      await simulateMovements(page);
      const calls: string[] = [];
      page.on('request', (req) => {
        if (req.url().startsWith(api + '/'))
          calls.push(req.method() + ' ' + new URL(req.url()).pathname);
      });
      if (failRead)
        await page.route(
          api + '/accounts/acc-1',
          (route) =>
            route.continue({ url: api + '/accounts/acc-1?error=true' }),
          { times: 1 },
        );
      await page.goto('/movimientos/nuevo');
      const response = page.waitForResponse(
        (r) =>
          r.request().method() === 'POST' && r.url() === api + '/movements',
      );
      await page
        .getByRole('button', { name: 'Registrar débito de prueba' })
        .click();
      const { id } = await (await response).json();
      await expect(page).toHaveURL(/\/cuentas\/acc-1$/);
      const notice = page.getByText('Movimiento registrado correctamente.');
      await expect(notice).toBeVisible();
      if (failRead) {
        await expect(page.getByRole('alert')).toContainText(
          'No pudimos cargar la cuenta',
        );
        await page.getByRole('button', { name: 'Reintentar' }).click();
      }
      await expect(page.getByRole('article')).toContainText('S/ 1,244.50');
      await expect(notice).toBeVisible();
      await expect(
        page.getByText(id + ', mov-2', { exact: true }),
      ).toBeVisible();
      const expected = [
        'POST /api/movements',
        'GET /api/accounts/acc-1',
        'GET /api/movements',
      ];
      if (failRead) expected.push('GET /api/accounts/acc-1');
      expect(calls.sort()).toEqual(expected.sort());
    },
  );
}
test('[AC-07] T-15 · un POST fallido no cambia de vista ni confirma el registro', async ({
  page,
}) => {
  await simulateMovements(page);
  let attempts = 0;
  await page.route(api + '/movements', (route) => {
    attempts++;
    return route.continue({ url: api + '/movements?error=true' });
  });
  await page.goto('/movimientos/nuevo');
  await page
    .getByRole('button', { name: 'Registrar débito de prueba' })
    .click();
  await expect(page.getByText('Registro fallido')).toBeVisible();
  await expect(page).toHaveURL(/\/movimientos\/nuevo$/);
  await expect(
    page.getByText('Movimiento registrado correctamente.'),
  ).toHaveCount(0);
  expect(attempts).toBe(1);
});

test('[AC-11] T-03 · salir durante una consulta cancela la petición del panel React', async ({
  page,
}) => {
  await simulateMovements(page);
  const path = api + '/accounts/acc-1';
  await page.route(path, (route) =>
    route.continue({ url: path + '?delay=5000' }),
  );
  const canceled = page.waitForEvent('requestfailed', (req) =>
    req.url().startsWith(path),
  );
  await page.goto('/cuentas/acc-1');
  await expect(
    page.getByText('Cargando cuenta…', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Cuentas', exact: true }).click();
  await canceled;
  await page.getByRole('link', { name: /Ahorros/ }).click();
  await expect(page.getByRole('article')).toContainText('US$ 850.00');
  await expect(page.getByText('mov-1', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

import { test, expect, type Page } from './bank';

const list = 'http://127.0.0.1:3001/api/movements';
const back = (page: Page) =>
  page.getByRole('link', { name: /Volver a (mi cuenta|movimientos)/ });

async function seed(page: Page, accountId: string) {
  // Generar filas con detalle consultable y altura suficiente tras filtrar.
  for (let i = 0; i < 18; i++) {
    const response = await page.request.post(list, {
      data: {
        accountId,
        amountCents: 10,
        type: 'credit',
        concept: 'Café local ' + i,
      },
    });
    expect(response.status()).toBe(201);
  }
}

async function select(page: Page, query: string, offset: number) {
  await page.getByRole('searchbox').fill(query);
  const rows = page.getByRole('link', { name: /Café local/ });
  await expect(rows).toHaveCount(18);
  await page.evaluate((y) => window.scrollTo(0, y), offset);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(offset);
  // Pulsar una fila ya visible sin que Playwright desplace la ventana.
  const index = await rows.evaluateAll((links) =>
    links.findIndex((link) => {
      const rect = link.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    }),
  );
  expect(index).toBeGreaterThanOrEqual(0);
  const row = rows.nth(index);
  const path = await row.getAttribute('href');
  await row.click();
  await expect(page).toHaveURL(path!);
  await expect(page.getByRole('article')).toContainText('Café local');
  return path!;
}

async function restored(
  page: Page,
  path: string,
  query: string,
  offset: number,
) {
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('searchbox')).toHaveValue(query);
  if (query)
    await expect(page.getByRole('link', { name: /Café local/ })).toHaveCount(
      18,
    );
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(offset);
}

for (const path of ['/cuentas/acc-1', '/cuentas/acc-2', '/movimientos']) {
  test(
    '[AC-05] T-21 · enlace Vue, recarga, Adelante y Atrás desde ' + path,
    async ({ page }) => {
      await seed(page, path.endsWith('acc-2') ? 'acc-2' : 'acc-1');
      await page.goto(path);
      const detail = await select(page, 'Café', 580);
      await page.reload();
      const length = await page.evaluate(() => history.length);
      await expect(back(page)).toHaveAttribute('href', path);
      let reads = 0;
      await page.route(list, (route) => {
        reads++;
        return route.continue({ url: list + '?delay=350' });
      });
      await back(page).click();
      await restored(page, path, 'Café', 580);
      expect(reads).toBe(1);
      await page.goForward();
      await expect(page).toHaveURL(detail);
      await expect(back(page)).toHaveAttribute('href', path);
      await page.goBack();
      await restored(page, path, 'Café', 580);
      expect(reads).toBe(2);
      expect(await page.evaluate(() => history.length)).toBe(length);
    },
  );
}

test('[AC-05] T-21 · entradas independientes para dos cuentas y dos visitas a la primera', async ({
  page,
}) => {
  await seed(page, 'acc-1');
  await seed(page, 'acc-2');
  const visits = [
    ['/cuentas/acc-1', 'Café', 410],
    ['/cuentas/acc-2', 'local', 520],
    ['/cuentas/acc-1', 'Café local', 710],
  ] as const;
  for (const [path, query, y] of visits) {
    await page.goto(path);
    await select(page, query, y);
  }
  for (const [index, [path, query, y]] of [...visits].reverse().entries()) {
    await expect(back(page)).toHaveAttribute('href', path);
    await page.goBack();
    await restored(page, path, query, y);
    if (index < visits.length - 1) await page.goBack();
  }
});

for (const invalid of [false, true]) {
  test(
    '[AC-05] T-22 · recarga de detalle ' +
      (invalid ? 'con origen incoherente' : 'desde enlace directo'),
    async ({ page }) => {
      await page.goto('/cuentas/acc-1');
      await page.goto('/movimientos/mov-1');
      if (invalid)
        await page.evaluate(() => {
          const path = location.pathname,
            origin = '/cuentas/acc-2';
          history.replaceState(
            { shell: { path, origin }, movements: { path, origin } },
            '',
          );
        });
      await page.reload();
      const length = await page.evaluate(() => history.length);
      await expect(back(page)).toHaveAttribute('href', '/movimientos');
      await back(page).click();
      await restored(page, '/movimientos', '', 0);
      expect(await page.evaluate(() => history.length)).toBe(length);
    },
  );
}

test('[AC-05] T-22 · descartar la restauración de una lista desmontada', async ({
  page,
}) => {
  await seed(page, 'acc-1');
  await page.goto('/cuentas/acc-1');
  await select(page, 'Café', 490);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    list,
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  const waiting = page.waitForRequest(list);
  await back(page).click();
  const pending = await waiting;
  const cancelled = page.waitForEvent(
    'requestfailed',
    (req) => req === pending,
  );
  try {
    await page.getByRole('navigation').getByText('Movimientos').click();
    await cancelled;
  } finally {
    release();
  }
  await restored(page, '/movimientos', '', 0);
});

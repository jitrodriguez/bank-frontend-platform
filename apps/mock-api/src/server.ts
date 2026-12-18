import { randomUUID } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

type Account = {
  id: string;
  name: string;
  currency: 'PEN' | 'USD';
  balanceCents: number;
};

export type Movement = {
  id: string;
  accountId: string;
  type: 'credit' | 'debit';
  amountCents: number;
  currency: Account['currency'];
  concept: string;
  createdAt: string;
};

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function fail(
  res: ServerResponse,
  status: number,
  code: string,
  message: string,
) {
  send(res, status, { code, message });
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  req.setEncoding('utf8');
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 65536) return null;
  }
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

export function initialData() {
  const accounts: Account[] = [
    {
      id: 'acc-1',
      name: 'Cuenta diaria',
      currency: 'PEN',
      balanceCents: 125000,
    },
    { id: 'acc-2', name: 'Ahorros', currency: 'USD', balanceCents: 85000 },
  ];
  const movements: Movement[] = [
    {
      id: 'mov-2',
      accountId: 'acc-1',
      type: 'debit',
      amountCents: 2500,
      currency: 'PEN',
      concept: 'Mercado',
      createdAt: '2026-01-12T15:00:00.000Z',
    },
    {
      id: 'mov-1',
      accountId: 'acc-2',
      type: 'credit',
      amountCents: 10000,
      currency: 'USD',
      concept: 'Depósito',
      createdAt: '2026-01-10T10:00:00.000Z',
    },
  ];

  return { accounts, movements };
}

export interface Storage {
  read(resource: 'accounts' | 'movements', id?: string): Promise<unknown[]>;
  save(
    movement: Movement,
    req: IncomingMessage,
  ): Promise<'ok' | 'quota' | 'overflow'>;
}

export function createHandler(storage?: Storage) {
  const { accounts, movements } = initialData();
  async function addMovement(
    data: unknown,
    res: ServerResponse,
    req: IncomingMessage,
  ) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return fail(
        res,
        400,
        'INVALID_BODY',
        'Se requiere un objeto JSON válido.',
      );
    }
    const { accountId, amountCents, concept, type } = data as Record<
      string,
      unknown
    >;
    if (typeof accountId !== 'string' || !accountId.trim()) {
      return fail(
        res,
        400,
        'INVALID_ACCOUNT',
        'Indica el identificador de la cuenta.',
      );
    }
    const account = accounts.find((item) => item.id === accountId);
    if (!account)
      return fail(res, 404, 'ACCOUNT_NOT_FOUND', 'Cuenta no encontrada.');
    if (
      typeof amountCents !== 'number' ||
      !Number.isSafeInteger(amountCents) ||
      amountCents <= 0
    ) {
      return fail(
        res,
        400,
        'INVALID_AMOUNT',
        'El importe debe ser un entero positivo en centavos.',
      );
    }
    if (typeof concept !== 'string' || !concept.trim()) {
      return fail(res, 400, 'INVALID_CONCEPT', 'Indica un concepto.');
    }
    if (type !== 'credit' && type !== 'debit') {
      return fail(res, 400, 'INVALID_TYPE', 'El tipo debe ser credit o debit.');
    }
    const balance =
      account.balanceCents + (type === 'credit' ? amountCents : -amountCents);
    if (!storage && !Number.isSafeInteger(balance)) {
      return fail(
        res,
        400,
        'INVALID_AMOUNT',
        'El saldo excedería el rango de enteros seguros.',
      );
    }
    const movement: Movement = {
      id: randomUUID(),
      accountId,
      type,
      amountCents,
      currency: account.currency,
      concept: concept.trim(),
      createdAt: new Date().toISOString(),
    };
    if (storage) {
      const result = await storage.save(movement, req);
      if (result === 'quota') {
        res.setHeader('Retry-After', '60');
        return fail(
          res,
          429,
          'RATE_LIMIT',
          'Máximo de 10 registros por minuto. Espera un minuto.',
        );
      }
      if (result === 'overflow')
        return fail(
          res,
          400,
          'INVALID_AMOUNT',
          'El saldo excedería el rango de enteros seguros.',
        );
    } else {
      account.balanceCents = balance;
      movements.unshift(movement);
    }
    res.setHeader('Location', '/api/movements/' + movement.id);
    send(res, 201, movement);
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-store');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        });
        return res.end();
      }

      const { pathname, searchParams } = new URL(
        'http://localhost/' + (req.url ?? '').replace(/^\//, ''),
      );
      const delay = searchParams.get('delay') ?? '0';
      if (!/^\d+$/.test(delay) || Number(delay) > 10000) {
        return fail(
          res,
          400,
          'INVALID_DELAY',
          'Usa una demora de 0 a 10000 ms.',
        );
      }
      if (Number(delay)) await wait(Number(delay));
      if (searchParams.get('error') === 'true') {
        return fail(res, 500, 'SIMULATED_ERROR', 'Error simulado.');
      }

      if (req.method === 'POST' && pathname === '/api/movements') {
        return await addMovement(await readBody(req), res, req);
      }
      const match = /^\/api\/(accounts|movements)(?:\/([^/]+))?$/.exec(
        pathname,
      );
      if (req.method !== 'GET' || !match) {
        return fail(res, 404, 'NOT_FOUND', 'Ruta no encontrada.');
      }
      const [, resource, id] = match;
      if (storage) {
        const rows = await storage.read(
          resource === 'accounts' ? 'accounts' : 'movements',
          id,
        );
        if (!id)
          return send(
            res,
            200,
            searchParams.get('empty') === 'true' ? [] : rows,
          );
        if (rows.length) return send(res, 200, rows[0]);
      } else {
        const items = resource === 'accounts' ? accounts : movements;
        if (!id)
          return send(
            res,
            200,
            searchParams.get('empty') === 'true' ? [] : items,
          );
        const item = items.find((entry) => entry.id === id);
        if (item) return send(res, 200, item);
      }
      if (resource === 'accounts')
        return fail(res, 404, 'ACCOUNT_NOT_FOUND', 'Cuenta no encontrada.');
      return fail(res, 404, 'MOVEMENT_NOT_FOUND', 'Movimiento no encontrado.');
    } catch {
      fail(res, 503, 'UNAVAILABLE', 'Servicio temporalmente no disponible.');
    }
  };
}
export function createMockServer(storage?: Storage) {
  return createServer(createHandler(storage));
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const port = Number(process.env.PORT ?? 3001);
  createMockServer().listen(port, '127.0.0.1', () => {
    console.log('Mock API en http://127.0.0.1:' + port);
  });
}

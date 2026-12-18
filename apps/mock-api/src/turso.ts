import { createClient, type Client } from '@libsql/client/http';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { initialData, type Storage, type Movement } from './server.ts';

export function connect() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) throw Error('Faltan credenciales de Turso');
  return createClient({ url, authToken });
}
function insert(m: Movement) {
  return {
    sql: 'INSERT INTO movements(id,accountId,type,amountCents,currency,concept,createdAt) VALUES (?,?,?,?,?,?,?)',
    args: [
      m.id,
      m.accountId,
      m.type,
      m.amountCents,
      m.currency,
      m.concept,
      m.createdAt,
    ],
  };
}
export async function initialize(db: Client, reset = false) {
  const { accounts, movements } = initialData();
  await db.batch(
    [
      'CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,name TEXT,currency TEXT,balanceCents INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS movements(id TEXT PRIMARY KEY,accountId TEXT REFERENCES accounts(id),type TEXT,amountCents INTEGER,currency TEXT,concept TEXT,createdAt TEXT)',
      'CREATE TABLE IF NOT EXISTS quota(client TEXT, at INTEGER)',
      'CREATE INDEX IF NOT EXISTS quota_time ON quota(at)',
      ...(reset
        ? ['DELETE FROM movements', 'DELETE FROM accounts', 'DELETE FROM quota']
        : []),
      ...accounts.map((a) => ({
        sql: 'INSERT OR IGNORE INTO accounts VALUES (?,?,?,?)',
        args: [a.id, a.name, a.currency, a.balanceCents],
      })),
      ...movements.reverse().map((m) => {
        const stmt = insert(m);
        return {
          ...stmt,
          sql: stmt.sql.replace('INSERT INTO', 'INSERT OR IGNORE INTO'),
        };
      }),
    ],
    'write',
  );
}

export function persistent(
  db: Client,
  secret: string,
  clock = Date.now,
): Storage {
  if (!secret) throw Error('Falta la clave de cuota');
  return {
    async read(resource, id) {
      const table = resource === 'accounts' ? 'accounts' : 'movements';
      const rows = await db.execute({
        sql:
          'SELECT * FROM ' +
          table +
          (id
            ? ' WHERE id=?'
            : table === 'movements'
              ? ' ORDER BY rowid DESC'
              : ' ORDER BY id'),
        args: id ? [id] : [],
      });
      return rows.rows;
    },
    async save(m, req) {
      const ip = req.headers['x-vercel-forwarded-for'];
      if (typeof ip !== 'string' || !isIP(ip)) throw Error('IP no disponible');
      const client = createHmac('sha256', secret).update(ip).digest('hex');
      // Serialize the rolling window check and the two business writes across instances.
      const tx = await db.transaction('write');
      try {
        const now = clock();
        await tx.execute({
          sql: 'DELETE FROM quota WHERE at<=?',
          args: [now - 60000],
        });
        const count = await tx.execute({
          sql: 'SELECT count(*) AS n FROM quota WHERE client=?',
          args: [client],
        });
        if (Number(count.rows[0]?.n) >= 10) {
          await tx.rollback();
          return 'quota';
        }
        await tx.execute({
          sql: 'INSERT INTO quota VALUES (?,?)',
          args: [client, now],
        });
        await tx.execute(insert(m));
        const delta = m.type === 'credit' ? m.amountCents : -m.amountCents;
        const result = await tx.execute({
          sql: 'UPDATE accounts SET balanceCents=balanceCents+? WHERE id=? AND balanceCents+? BETWEEN -9007199254740991 AND 9007199254740991',
          args: [delta, m.accountId, delta],
        });
        if (result.rowsAffected !== 1) {
          await tx.rollback();
          return 'overflow';
        }
        await tx.commit();
        return 'ok';
      } finally {
        tx.close();
      }
    },
  };
}

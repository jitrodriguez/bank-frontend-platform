import { connect, initialize } from './turso.ts';
const action = process.argv[2];
if (action !== 'init' && action !== 'reset-demo-confirmed')
  throw Error('Usa init o reset-demo-confirmed');
const db = connect();
try {
  await initialize(db, action === 'reset-demo-confirmed');
} finally {
  db.close();
}

import { createHandler } from './server.ts';
import { connect, persistent } from './turso.ts';
export default createHandler(
  persistent(connect(), process.env.DEMO_IP_SECRET ?? ''),
);

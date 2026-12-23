import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './entities';

export function createDatabase(url: string) {
  const pool = new pg.Pool({ connectionString: url, max: 20 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (error) => console.error('Idle database connection failed', error));
  return Object.assign(drizzle(pool, { schema }), { close: () => pool.end() });
}

export type Database = ReturnType<typeof createDatabase>;

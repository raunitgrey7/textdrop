import { neon } from '@neondatabase/serverless';

/**
 * Runs one SQL statement.
 *
 * With DATABASE_URL it goes to Postgres (Neon) over HTTPS. No connection stays open between
 * two requests, which is what serverless functions need. Without DATABASE_URL a small Postgres
 * inside this process is used, so the project runs on a laptop without any setup.
 */
export async function query<Row>(sql: string, params: unknown[] = []): Promise<Row[]> {
  const url = process.env.DATABASE_URL;
  if (url) return (await neon(url).query(sql, params)) as Row[];
  if (process.env.VERCEL) throw new Error('DATABASE_URL is not set');
  const { localQuery } = await import('./db-local');
  return localQuery<Row>(sql, params);
}

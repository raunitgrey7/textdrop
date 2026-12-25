import { PGlite } from '@electric-sql/pglite';

// Only for local work. Next reloads this file during development, so the open database is kept
// outside of the module. The deployed app never gets here.
const keep = globalThis as typeof globalThis & { localDb?: PGlite };

export async function localQuery<Row>(sql: string, params: unknown[]): Promise<Row[]> {
  keep.localDb ??= new PGlite(process.env.LOCAL_DB ?? '.data');
  return (await keep.localDb.query<Row>(sql, params)).rows;
}

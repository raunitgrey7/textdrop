import { randomBytes } from 'node:crypto';
import { MAX_TIME } from './clock';
import { query } from './db';
import { InputError, type NewPaste } from './new-paste';

export type Paste = { content: string; remainingViews: number | null; expiresAt: Date | null };

const TABLE = `
  CREATE TABLE IF NOT EXISTS pastes (
    id         text PRIMARY KEY,
    content    text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz,
    max_views  bigint CHECK (max_views >= 1),
    views      bigint NOT NULL DEFAULT 0,
    CHECK (max_views IS NULL OR views <= max_views)
  )`;
const TABLE_IS_MISSING = '42P01';

/** The first request on an empty database creates the table. A deployment needs no extra step. */
async function run<Row>(sql: string, params: unknown[]): Promise<Row[]> {
  try {
    return await query<Row>(sql, params);
  } catch (error) {
    if ((error as { code?: string }).code !== TABLE_IS_MISSING) throw error;
    // Two first requests can collide here. That is fine: if there is still no table, the next line fails.
    await query(TABLE).catch(() => undefined);
    return query<Row>(sql, params);
  }
}

export async function createPaste(paste: NewPaste, now: Date): Promise<string> {
  const id = randomBytes(9).toString('base64url'); // 12 characters, 72 random bits: not guessable
  const expiresAt = paste.ttlSeconds === null ? null : now.getTime() + paste.ttlSeconds * 1000;
  if (expiresAt !== null && expiresAt > MAX_TIME) throw new InputError('ttl_seconds is too large.');
  await run('INSERT INTO pastes (id, content, expires_at, max_views) VALUES ($1, $2, $3, $4)', [
    id,
    paste.content,
    expiresAt === null ? null : new Date(expiresAt).toISOString(),
    paste.maxViews,
  ]);
  return id;
}

type ViewedRow = { content: string; expires_at: Date | null; remaining_views: number | null };

/**
 * Counts one view and returns the paste, or null when it is not available.
 *
 * Checking the limits and counting the view is ONE statement. Postgres locks the row while it
 * runs, so of two requests that arrive together only one can take the last view.
 */
export async function viewPaste(id: string, now: Date): Promise<Paste | null> {
  if (!/^[\w-]{12}$/.test(id)) return null;
  const [row] = await run<ViewedRow>(
    `UPDATE pastes
        SET views = views + 1
      WHERE id = $1
        AND (expires_at IS NULL OR expires_at > $2)
        AND (max_views IS NULL OR views < max_views)
  RETURNING content, expires_at, (max_views - views)::float8 AS remaining_views`,
    [id, now.toISOString()],
  );
  return row
    ? { content: row.content, expiresAt: row.expires_at, remainingViews: row.remaining_views }
    : null;
}

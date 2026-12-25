export type NewPaste = { content: string; ttlSeconds: number | null; maxViews: number | null };

/** The sender made a mistake. The message is shown to them. */
export class InputError extends Error {}

/** Checks the JSON body of "create a paste". Unknown fields are ignored. */
export function readNewPaste(body: unknown): NewPaste {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new InputError('Send a JSON object with the field content.');
  }
  const { content, ttl_seconds, max_views } = body as Record<string, unknown>;
  if (typeof content !== 'string' || content === '')
    throw new InputError('content must be a non-empty string.');
  // Postgres cannot store these two in a text column. Better a clear answer than a server error.
  if (content.includes('\0') || !content.isWellFormed())
    throw new InputError('content has characters that cannot be stored.');
  return {
    content,
    ttlSeconds: optionalCount('ttl_seconds', ttl_seconds),
    maxViews: optionalCount('max_views', max_views),
  };
}

function optionalCount(name: string, value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (!Number.isSafeInteger(value) || (value as number) < 1)
    throw new InputError(`${name} must be a whole number of 1 or more.`);
  return value as number;
}

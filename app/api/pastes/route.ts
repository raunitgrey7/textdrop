import { currentTime } from '@/lib/clock';
import { api, json, methodNotAllowed, problem } from '@/lib/http';
import { readNewPaste } from '@/lib/new-paste';
import { createPaste } from '@/lib/pastes';

const MAX_BYTES = 1_000_000;

export const POST = api(async (request: Request) => {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BYTES) return problem(413, 'A paste can have up to 1 MB.');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return problem(400, 'The request body is not valid JSON.');
  }
  const id = await createPaste(readNewPaste(body), currentTime(request.headers));
  return json(201, { id, url: new URL(`/p/${id}`, request.url).href });
});

const refuse = methodNotAllowed('POST');
export { refuse as GET, refuse as PUT, refuse as PATCH, refuse as DELETE };

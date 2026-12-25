import { InputError } from './new-paste';

export function json(status: number, body: object, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export const problem = (status: number, error: string) => json(status, { error });

/** Every API answer is JSON, also when something breaks. */
export function api<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof InputError) return problem(400, error.message);
      console.error(error);
      return problem(500, 'Something went wrong on the server. Please try again.');
    }
  };
}

export const methodNotAllowed = (allowed: string) => async () =>
  json(405, { error: `This address only accepts ${allowed}.` }, { Allow: allowed });

import { query } from '@/lib/db';
import { json, methodNotAllowed } from '@/lib/http';

export const dynamic = 'force-dynamic';

const PATIENCE_MS = 3000;

/** Healthy means: the database answers in time. */
export async function GET() {
  const tooLate = new Promise<false>((resolve) => setTimeout(resolve, PATIENCE_MS, false));
  const answered = query('SELECT 1').then(
    () => true,
    () => false,
  );
  const ok = await Promise.race([answered, tooLate]);
  return json(ok ? 200 : 503, { ok });
}

const refuse = methodNotAllowed('GET');
export { refuse as POST, refuse as PUT, refuse as PATCH, refuse as DELETE };

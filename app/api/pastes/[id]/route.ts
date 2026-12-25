import { currentTime } from '@/lib/clock';
import { api, json, methodNotAllowed, problem } from '@/lib/http';
import { viewPaste } from '@/lib/pastes';

export const GET = api(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const paste = await viewPaste((await params).id, currentTime(request.headers));
    // One answer for "never existed", "expired" and "no views left": nobody can find out which it was.
    if (!paste) return problem(404, 'This paste is not available.');
    return json(200, {
      content: paste.content,
      remaining_views: paste.remainingViews,
      expires_at: paste.expiresAt?.toISOString() ?? null,
    });
  },
);

const refuse = methodNotAllowed('GET');
export { refuse as POST, refuse as PUT, refuse as PATCH, refuse as DELETE };

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { currentTime } from '@/lib/clock';
import { viewPaste } from '@/lib/pastes';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'A shared text' };

export default async function PastePage({ params }: { params: Promise<{ id: string }> }) {
  const paste = await viewPaste((await params).id, currentTime(await headers()));
  if (!paste) notFound();
  const { content, remainingViews, expiresAt } = paste;
  return (
    <>
      <h1>A shared text</h1>
      <p className="lead">
        {remainingViews === null
          ? 'No view limit.'
          : remainingViews === 0
            ? 'This was the last view. Copy the text now if you need it.'
            : `Views left: ${remainingViews}.`}{' '}
        {expiresAt && (
          <>
            Expires on <time dateTime={expiresAt.toISOString()}>{expiresAt.toUTCString()}</time>.
          </>
        )}
      </p>
      {/* React writes the text as text. HTML or scripts inside it are shown, never run. */}
      <pre className="card">{content}</pre>
      <p>
        <a href="/">Share your own text</a>
      </p>
    </>
  );
}

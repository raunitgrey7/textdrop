'use client';

export default function Problem({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <h1>Something went wrong</h1>
      <p className="lead">The text could not be loaded. It is not lost.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </>
  );
}

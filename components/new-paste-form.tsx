'use client';

import { useState, type FormEvent } from 'react';

const LIFETIMES = [
  ['', 'Never'],
  ['600', 'After 10 minutes'],
  ['3600', 'After 1 hour'],
  ['86400', 'After 1 day'],
  ['604800', 'After 1 week'],
] as const;

export function NewPasteForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const numberOrNothing = (name: string) => (form.get(name) ? Number(form.get(name)) : undefined);
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/pastes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: form.get('content'),
          ttl_seconds: numberOrNothing('ttl_seconds'),
          max_views: numberOrNothing('max_views'),
        }),
      });
      const answer = await response.json();
      if (response.ok) setLink(answer.url);
      else setError(answer.error);
    } catch {
      setError('The server did not answer. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copying did not work. Select the link and copy it by hand.');
    }
  }

  if (link) {
    return (
      <section className="card" aria-live="polite">
        <h2>Your link is ready</h2>
        <div className="copy-row">
          <input
            aria-label="Link to your text"
            readOnly
            value={link}
            onFocus={(event) => event.currentTarget.select()}
          />
          <button type="button" onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="hint">Opening the link counts as a view, also when you do it yourself.</p>
        <p>
          <a href={link}>Open it</a> or <a href="/">share another text</a>
        </p>
      </section>
    );
  }

  return (
    <form className="card" onSubmit={save}>
      <label htmlFor="content">Text</label>
      <textarea id="content" name="content" rows={9} required spellCheck={false} autoFocus />
      <div className="options">
        <div>
          <label htmlFor="ttl_seconds">Expires</label>
          <select id="ttl_seconds" name="ttl_seconds" defaultValue="">
            {LIFETIMES.map(([seconds, label]) => (
              <option key={label} value={seconds}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="max_views">Views allowed</label>
          <input
            id="max_views"
            name="max_views"
            type="number"
            min={1}
            step={1}
            placeholder="No limit"
            inputMode="numeric"
          />
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {busy ? 'Saving' : 'Create link'}
      </button>
    </form>
  );
}

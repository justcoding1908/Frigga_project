import { useState } from 'react';

/** Copies the page's link. If the browser refuses, the link is shown to copy by hand. */
export function ShareButton({ url }: { url: string }) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  }

  return (
    <div className="share">
      <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
        Share
      </button>
      <span role="status">{result === 'copied' ? 'Link copied' : ''}</span>
      {result === 'failed' && (
        <label className="field">
          Copy this link
          <input readOnly value={url} onFocus={(e) => e.target.select()} autoFocus />
        </label>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { sanitizeHtml } from '../author/markdown';
import { typeset } from '../author/typeset';

/**
 * Loads a review from /public/review-content/review{id}.json, sanitizes it,
 * renders it, then typesets the LaTeX.
 *
 * Content is fetched (not embedded) so author LaTeX with backslashes never has
 * to survive JS string escaping — the JSON file is the single source of truth.
 * `onLoad` reports whether the review has editor source (a `markdown` field).
 */
export default function ReviewArticle({ id, onLoad }) {
  const ref = useRef(null);
  const [loaded, setLoaded] = useState({ id: null, html: null });
  const html = loaded.id === id ? loaded.html : null;

  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}review-content/review${id}.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        if (cancelled) return;
        setLoaded({ id, html: sanitizeHtml(d.html ?? '') });
        onLoad?.({ editable: typeof d.markdown === 'string' });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ id, html: '<p><em>Review content is being ported. Check back soon.</em></p>' });
      });
    return () => { cancelled = true; };
  }, [id, onLoad]);

  useEffect(() => {
    if (html != null && ref.current) typeset(ref.current);
  }, [html]);

  if (html == null) {
    return <p className="review-loading"><em>Loading review…</em></p>;
  }
  return (
    <div
      className="review-text-content"
      ref={ref}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

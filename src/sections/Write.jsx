import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { renderMarkdown } from '../author/markdown';
import { typeset } from '../author/typeset';
import { prepareImage, preparePdf } from '../author/files';
import { UPLOAD_SCHEME, loadArticle, publishArticle, validLink } from '../author/publish';
import { OWNER, REPO } from '../author/github';
import { CATEGORY_ORDER, CATEGORY_META } from '../data/categories';

const DRAFT_KEY = 'author-draft-v1';

const EMPTY_META = {
  title: '',
  authors: '',
  venue: '',
  date: String(new Date().getFullYear()),
  category: CATEGORY_ORDER[0],
  tag: '',
  summary: '',
  link: '',
};

const STARTER = `## Overview

Write in Markdown. Inline math goes in $...$, display math in $$...$$:

$$
\\hat{x}_{k|k} = \\hat{x}_{k|k-1} + K_k\\left(z_k - H\\hat{x}_{k|k-1}\\right)
$$

Drop or paste an image anywhere in this box to add it.
`;

function loadDraft(editingId) {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (d && d.editingId === editingId) return d;
  } catch {
    // no usable draft
  }
  return null;
}

function saveDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Too big with images inlined; keep the text at least.
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, images: [] }));
    } catch {
      // storage unavailable
    }
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // storage unavailable
  }
}

// Toolbar actions: wrap the selection, or prefix each selected line.
const WRAPS = {
  bold: ['**', '**', 'bold text'],
  italic: ['*', '*', 'italic text'],
  code: ['`', '`', 'code'],
  math: ['$', '$', 'x^2'],
  displayMath: ['\n$$\n', '\n$$\n', '\\int_0^1 f(x)\\,dx'],
  link: ['[', '](https://)', 'link text'],
  codeBlock: ['\n```\n', '\n```\n', 'code'],
};
const PREFIXES = { h2: '## ', h3: '### ', list: '- ', olist: '1. ', quote: '> ' };

function Preview({ html }) {
  const ref = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current && typeset(ref.current), 150);
    return () => clearTimeout(t);
  }, [html]);
  return <div ref={ref} className="review-text-content preview" dangerouslySetInnerHTML={{ __html: html }} />;
}

function Write({ session, editingId, onPublished, onSignOut }) {
  const draft = useMemo(() => loadDraft(editingId), [editingId]);
  const [meta, setMeta] = useState(draft?.meta ?? EMPTY_META);
  const [markdown, setMarkdown] = useState(draft?.markdown ?? (editingId ? '' : STARTER));
  const [images, setImages] = useState(draft?.images ?? []);
  const [pdf, setPdf] = useState(null);
  const [loading, setLoading] = useState(editingId != null && !draft);
  const [tab, setTab] = useState('write');
  const [status, setStatus] = useState(null); // {kind: 'error'|'busy'|'done'|'confirm', ...}
  const textRef = useRef(null);
  const dirty = useRef(false);

  // Editing an existing article: pull its source from the repo.
  useEffect(() => {
    if (editingId == null || draft) return;
    let cancelled = false;
    loadArticle(session.token, editingId)
      .then(({ meta: m, markdown: md }) => {
        if (cancelled) return;
        setMeta({ ...EMPTY_META, ...m });
        setMarkdown(md);
      })
      .catch((err) => !cancelled && setStatus({ kind: 'error', message: err.message }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [editingId, draft, session.token]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => saveDraft({ editingId, meta, markdown, images }), 500);
    return () => clearTimeout(t);
  }, [editingId, meta, markdown, images, loading]);

  useEffect(() => {
    const warn = (e) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const deferred = useDeferredValue(markdown);
  const html = useMemo(() => {
    const byName = Object.fromEntries(images.map((i) => [i.name, i.dataUrl]));
    return renderMarkdown(deferred, (href) =>
      href.startsWith(UPLOAD_SCHEME) ? byName[href.slice(UPLOAD_SCHEME.length)] ?? '' : href,
    );
  }, [deferred, images]);

  const edit = (next) => {
    dirty.current = true;
    setMarkdown(next);
  };

  const setField = (k) => (e) => {
    dirty.current = true;
    setMeta((m) => ({ ...m, [k]: e.target.value }));
  };

  const replaceSelection = useCallback((fn) => {
    const ta = textRef.current;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const [insert, selStart, selEnd] = fn(value.slice(s, e));
    const next = value.slice(0, s) + insert + value.slice(e);
    dirty.current = true;
    setMarkdown(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + selStart, s + selEnd);
    });
  }, []);

  const wrap = (kind) => {
    const [before, after, placeholder] = WRAPS[kind];
    replaceSelection((sel) => {
      const inner = sel || placeholder;
      return [before + inner + after, before.length, before.length + inner.length];
    });
  };

  const prefix = (kind) => {
    const p = PREFIXES[kind];
    const ta = textRef.current;
    const lineStart = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
    ta.setSelectionRange(lineStart, ta.selectionEnd);
    replaceSelection((sel) => {
      const out = sel.split('\n').map((l) => p + l).join('\n');
      return [out, out.length, out.length];
    });
  };

  const addImages = async (fileList) => {
    const picked = [...fileList].filter((f) => f.type.startsWith('image/'));
    if (!picked.length) return;
    setStatus(null);
    const added = [];
    for (const file of picked) {
      try {
        const img = await prepareImage(file);
        const taken = new Set([...images, ...added].map((i) => i.name));
        let name = img.name;
        for (let n = 2; taken.has(name); n++) name = img.name.replace(/(\.\w+)$/, `-${n}$1`);
        added.push({ ...img, name });
      } catch (err) {
        setStatus({ kind: 'error', message: err.message });
      }
    }
    if (!added.length) return;
    setImages((cur) => [...cur, ...added]);
    replaceSelection(() => {
      const md = added.map((i) => `\n\n![Caption](${UPLOAD_SCHEME}${i.name})\n\n`).join('');
      return [md, 4, 11];
    });
  };

  const pickPdf = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPdf(await preparePdf(file));
      dirty.current = true;
    } catch (err) {
      setStatus({ kind: 'error', message: err.message });
    }
  };

  const onKeyDown = (e) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'b') wrap('bold');
    else if (k === 'i') wrap('italic');
    else if (k === 'k') wrap('link');
    else if (k === 'm') wrap(e.shiftKey ? 'displayMath' : 'math');
    else return;
    e.preventDefault();
  };

  const problems = [];
  if (!meta.title.trim()) problems.push('title');
  if (!/^\d{4}$/.test(meta.date.trim())) problems.push('a four-digit year');
  if (!markdown.trim()) problems.push('some text');
  if (!pdf && !validLink(meta.link.trim())) problems.push('a valid https:// PDF link');

  const publish = async () => {
    setStatus({ kind: 'busy' });
    try {
      const result = await publishArticle(session.token, { editingId, meta, markdown, images, pdf });
      dirty.current = false;
      clearDraft();
      setStatus({ kind: 'done', ...result });
      onPublished?.(result.id);
    } catch (err) {
      const message =
        err.status === 409 || err.status === 422
          ? 'The site changed on GitHub while you were writing. Publish again to retry on top of it.'
          : err.status === 401
            ? 'GitHub rejected the token (expired or revoked). Sign out and sign in with a new one.'
            : err.message;
      setStatus({ kind: 'error', message });
    }
  };

  const discard = () => {
    if (!confirm('Discard this draft?')) return;
    clearDraft();
    dirty.current = false;
    setMeta(EMPTY_META);
    setMarkdown(STARTER);
    setImages([]);
    setPdf(null);
    setStatus(null);
  };

  if (loading) return <p>Loading article…</p>;

  const usedImages = images.filter((i) => markdown.includes(`${UPLOAD_SCHEME}${i.name}`));

  return (
    <section className={`writer ${CATEGORY_META[meta.category]?.className ?? ''}`}>
      <div className="writer-head">
        <h2>{editingId != null ? 'Edit article' : 'New article'}</h2>
        <span className="writer-who">
          {session.login} · <button className="btn link" onClick={onSignOut}>Sign out</button>
        </span>
      </div>

      <div className="meta-grid">
        <label className="span-2">
          Paper title
          <input value={meta.title} onChange={setField('title')} required />
        </label>
        <label>
          Authors
          <input value={meta.authors} onChange={setField('authors')} />
        </label>
        <label>
          Venue
          <input value={meta.venue} onChange={setField('venue')} />
        </label>
        <label>
          Year
          <input value={meta.date} onChange={setField('date')} inputMode="numeric" maxLength={4} />
        </label>
        <label>
          Category
          <select value={meta.category} onChange={setField('category')}>
            {CATEGORY_ORDER.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>
          Tag
          <input value={meta.tag} onChange={setField('tag')} placeholder="e.g. RNN" />
        </label>
        <div className="field">
          <span>PDF</span>
          {pdf ? (
            <span className="file-chip">
              {pdf.name} <button className="btn link" onClick={() => setPdf(null)}>remove</button>
            </span>
          ) : (
            <span className="pdf-input">
              <input value={meta.link} onChange={setField('link')} placeholder="https://… or upload" />
              <label className="btn small">
                Upload
                <input type="file" accept="application/pdf" hidden onChange={pickPdf} />
              </label>
            </span>
          )}
        </div>
        <label className="span-2">
          One-line summary
          <textarea rows={2} value={meta.summary} onChange={setField('summary')} />
        </label>
      </div>

      <div className="editor-tabs" role="tablist">
        {['write', 'preview'].map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            {t === 'write' ? 'Write' : 'Preview'}
          </button>
        ))}
      </div>

      <div className={`editor tab-${tab}`}>
        <div className="editor-pane">
          <div className="toolbar" role="toolbar" aria-label="Formatting">
            <button title="Heading" onClick={() => prefix('h2')}>H2</button>
            <button title="Subheading" onClick={() => prefix('h3')}>H3</button>
            <button title="Bold (⌘B)" onClick={() => wrap('bold')}><b>B</b></button>
            <button title="Italic (⌘I)" onClick={() => wrap('italic')}><i>I</i></button>
            <button title="Link (⌘K)" onClick={() => wrap('link')}>Link</button>
            <span className="toolbar-gap" />
            <button title="Inline math (⌘M)" onClick={() => wrap('math')}>$x$</button>
            <button title="Display math (⇧⌘M)" onClick={() => wrap('displayMath')}>$$</button>
            <span className="toolbar-gap" />
            <button title="Bulleted list" onClick={() => prefix('list')}>• List</button>
            <button title="Numbered list" onClick={() => prefix('olist')}>1. List</button>
            <button title="Quote" onClick={() => prefix('quote')}>Quote</button>
            <button title="Code block" onClick={() => wrap('codeBlock')}>Code</button>
            <span className="toolbar-gap" />
            <label className="toolbar-file" title="Insert image">
              Image
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden
                onChange={(e) => { addImages(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
          <textarea
            ref={textRef}
            className="editor-text"
            value={markdown}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                addImages(e.clipboardData.files);
              }
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              if (e.dataTransfer.files.length) {
                e.preventDefault();
                addImages(e.dataTransfer.files);
              }
            }}
            spellCheck
            aria-label="Article body (Markdown)"
          />
        </div>
        <div className="preview-pane">
          <Preview html={html} />
        </div>
      </div>

      {usedImages.length > 0 && (
        <p className="attachments">
          Images to upload: {usedImages.map((i) => i.name).join(', ')}
        </p>
      )}

      {status?.kind === 'error' && <p className="form-error" role="alert">{status.message}</p>}

      {status?.kind === 'confirm' && (
        <div className="confirm-box">
          <p>
            This commits to <code>{OWNER}/{REPO}</code> on <code>main</code> and the site
            redeploys in about a minute.
          </p>
          <div className="form-actions">
            <button className="btn primary" onClick={publish}>Publish now</button>
            <button className="btn link" onClick={() => setStatus(null)}>Cancel</button>
          </div>
        </div>
      )}

      {status?.kind === 'done' && (
        <div className="confirm-box">
          <p>
            Published as review {status.id} (commit{' '}
            <a className="text-link" target="_blank" rel="noopener noreferrer"
              href={`https://github.com/${OWNER}/${REPO}/commit/${status.commitSha}`}>
              {status.commitSha.slice(0, 7)}
            </a>
            ). It will appear once the{' '}
            <a className="text-link" target="_blank" rel="noopener noreferrer"
              href={`https://github.com/${OWNER}/${REPO}/actions`}>
              deploy
            </a>{' '}
            finishes.
          </p>
        </div>
      )}

      {status?.kind !== 'done' && status?.kind !== 'confirm' && (
        <div className="form-actions publish-bar">
          <button
            className="btn primary"
            disabled={problems.length > 0 || status?.kind === 'busy'}
            onClick={() => setStatus({ kind: 'confirm' })}
          >
            {status?.kind === 'busy' ? 'Publishing…' : editingId != null ? 'Publish changes' : 'Publish'}
          </button>
          {problems.length > 0 && <span className="hint">Needs {problems.join(', ')}.</span>}
          <span className="hint">Draft saves in this browser automatically.</span>
          <button className="btn link" onClick={discard}>Discard draft</button>
        </div>
      )}
    </section>
  );
}

export default Write;

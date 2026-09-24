import { Marked } from 'marked';
import DOMPurify from 'dompurify';

// All article HTML, old or new, goes through here before touching the DOM.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && /^https?:/i.test(node.getAttribute('href') ?? '')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

export function sanitizeHtml(html) {
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['srcset'],
  });
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const marked = new Marked({
  gfm: true,
  renderer: {
    // A paragraph holding only an image becomes a captioned figure.
    paragraph({ tokens }) {
      if (tokens.length === 1 && tokens[0].type === 'image') {
        const { href, text, title } = tokens[0];
        const caption = title || text;
        return `<figure><img src="${escapeHtml(href)}" alt="${escapeHtml(text)}">${
          caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ''
        }</figure>\n`;
      }
      return `<p>${this.parser.parseInline(tokens)}</p>\n`;
    },
  },
});

// Code first (so `$` inside code is left alone), then \$, then $$…$$ / \[…\],
// then $…$ / \(…\). Inline $…$ must hug its content, so "$5 and $10" is prose.
const MATH = /(```[\s\S]*?```|`[^`\n]*`)|(\\\$)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$(?=\S)((?:\\.|[^$\\\n])*?\S)\$|\\\(([\s\S]+?)\\\)/g;

// Markdown with LaTeX → sanitized HTML. Math is lifted out before Markdown runs
// (so underscores and asterisks in TeX survive) and put back as MathJax
// delimiters. `resolveImage` maps an image href for previews.
export function renderMarkdown(md, resolveImage = (href) => href) {
  const math = [];
  const stash = (tex, display) => {
    math.push(display ? `\\[${escapeHtml(tex)}\\]` : `\\(${escapeHtml(tex)}\\)`);
    const token = `MATHTOKEN${math.length - 1}X`;
    return display ? `\n\n${token}\n\n` : token;
  };

  const protectedMd = md.replace(MATH, (m, code, dollar, dd, br, inl, par) => {
    if (code || dollar) return m;
    if (dd !== undefined) return stash(dd.trim(), true);
    if (br !== undefined) return stash(br.trim(), true);
    if (inl !== undefined) return stash(inl, false);
    return stash(par, false);
  });

  let html = marked.parse(protectedMd);
  html = html.replace(/<p>MATHTOKEN(\d+)X<\/p>/g, (_, i) => `<div class="math-display">${math[i]}</div>`);
  html = html.replace(/MATHTOKEN(\d+)X/g, (_, i) => math[i]);
  html = html.replace(/<img src="([^"]*)"/g, (_, href) => `<img src="${escapeHtml(resolveImage(unescape(href)))}"`);
  return sanitizeHtml(html);
}

function unescape(s) {
  return s.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
}

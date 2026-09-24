import { commitFiles, headSha, readRepoText, textToBase64 } from './github';
import { renderMarkdown } from './markdown';
import { slugify } from './files';

const LIST_PATH = 'src/data/readingList.json';
const reviewPath = (id) => `public/review-content/review${id}.json`;

export const UPLOAD_SCHEME = 'upload:';

export function validLink(link) {
  return link === '' || /^\/files\/[\w.-]+\.pdf$/.test(link) || /^https:\/\/[^\s"<>]+$/.test(link);
}

// Loads an editor-made article from the tip of the branch for editing.
export async function loadArticle(token, id) {
  const list = JSON.parse(await readRepoText(token, LIST_PATH));
  const meta = list.find((p) => p.id === id);
  const review = JSON.parse(await readRepoText(token, reviewPath(id)));
  if (!meta || typeof review.markdown !== 'string') {
    throw new Error('Only articles written in the editor can be edited here.');
  }
  return { meta, markdown: review.markdown };
}

// Everything goes up in one commit: images, optional PDF, the review body and
// the updated reading list. Returns { id, commitSha, files }.
export async function publishArticle(token, { editingId, meta, markdown, images, pdf }) {
  const parent = await headSha(token);
  const list = JSON.parse(await readRepoText(token, LIST_PATH, parent));

  const id = editingId ?? Math.max(0, ...list.map((p) => p.id)) + 1;
  const files = [];

  const imageDir = `article_images/r${id}`;
  let body = markdown;
  for (const img of images) {
    if (!body.includes(`${UPLOAD_SCHEME}${img.name}`)) continue; // removed from the text
    body = body.split(`(${UPLOAD_SCHEME}${img.name}`).join(`(/${imageDir}/${img.name}`);
    files.push({ path: `public/${imageDir}/${img.name}`, base64: img.dataUrl.slice(img.dataUrl.indexOf(',') + 1) });
  }

  let link = meta.link.trim();
  if (pdf) {
    const name = `${slugify(meta.title, 'paper')}-${id}.pdf`;
    files.push({ path: `public/files/${name}`, base64: pdf.base64 });
    link = `/files/${name}`;
  }
  if (!validLink(link)) throw new Error('PDF link must be an https:// URL.');

  const entry = {
    id,
    title: meta.title.trim(),
    authors: meta.authors.trim(),
    venue: meta.venue.trim(),
    date: meta.date.trim(),
    tag: meta.tag.trim(),
    summary: meta.summary.trim(),
    link,
    category: meta.category,
  };

  const review = { html: renderMarkdown(body), markdown: body };
  files.push({ path: reviewPath(id), base64: textToBase64(`${JSON.stringify(review, null, 2)}\n`) });

  const at = list.findIndex((p) => p.id === id);
  if (at >= 0) list[at] = entry;
  else list.push(entry);
  files.push({ path: LIST_PATH, base64: textToBase64(`${JSON.stringify(list, null, 2)}\n`) });

  const verb = at >= 0 ? 'Update' : 'Add';
  const commitSha = await commitFiles(token, parent, files, `${verb} review: ${entry.title}`);
  return { id, commitSha, files: files.map((f) => f.path) };
}

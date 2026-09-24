import { bytesToBase64 } from './github';

const MAX_SIDE = 2000;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_PDF_BYTES = 40 * 1024 * 1024;
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

export function slugify(s, fallback = 'file') {
  const slug = s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || fallback;
}

const readBytes = async (file) => new Uint8Array(await file.arrayBuffer());

function sniffImage(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
  if (b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

// Checks the real file type (not the extension), downsizes anything larger than
// MAX_SIDE, and re-encodes through a canvas, which also drops EXIF/GPS data.
// GIFs are kept as-is so animations survive. SVG is refused: it can carry script.
export async function prepareImage(file) {
  if (file.size > MAX_IMAGE_BYTES) throw new Error(`${file.name} is over 15 MB.`);
  const bytes = await readBytes(file);
  const type = sniffImage(bytes);
  if (!type) throw new Error(`${file.name} isn't a JPEG, PNG, WebP or GIF.`);

  const base = slugify(file.name.replace(/\.[^.]+$/, ''), 'image');
  if (type === 'image/gif') {
    return { name: `${base}.gif`, dataUrl: `data:${type};base64,${bytesToBase64(bytes)}` };
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Browsers without a WebP encoder silently fall back to PNG.
  const dataUrl = canvas.toDataURL(type, 0.88);
  const outType = dataUrl.slice(5, dataUrl.indexOf(';'));
  return { name: `${base}.${IMAGE_TYPES[outType] ?? 'png'}`, dataUrl };
}

export async function preparePdf(file) {
  if (file.size > MAX_PDF_BYTES) throw new Error(`${file.name} is over 40 MB.`);
  const bytes = await readBytes(file);
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') {
    throw new Error(`${file.name} isn't a PDF.`);
  }
  return { name: file.name, base64: bytesToBase64(bytes) };
}

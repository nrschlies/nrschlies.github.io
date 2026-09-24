// Author accounts are registered offline with `npm run users -- add` and shipped in
// users.json. Each entry holds that author's GitHub token encrypted under their
// password (PBKDF2-SHA256 → AES-256-GCM). The file is public, so its safety
// rests on the passwords being long and random — the script enforces that.
import registry from './users.json';

const enc = new TextEncoder();
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const hasAuthors = () => Object.keys(registry.users ?? {}).length > 0;

async function deriveKey(password, salt, iterations) {
  const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
}

// Returns the author's GitHub token, or throws one generic error so the form
// doesn't reveal whether the username exists.
export async function unlockAuthor(username, password) {
  const name = username.trim().toLowerCase();
  // Own keys only, so names like "constructor" can't hit Object.prototype.
  const user = Object.hasOwn(registry.users ?? {}, name) ? registry.users[name] : null;
  // Unknown users still pay for a key derivation, so timing doesn't tell either.
  const salt = user ? unb64(user.salt) : crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt, user?.iterations ?? 1_000_000);
  if (!user) throw new Error('Wrong username or password.');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(user.iv) }, key, unb64(user.ct));
    return new TextDecoder().decode(pt);
  } catch {
    throw new Error('Wrong username or password.');
  }
}

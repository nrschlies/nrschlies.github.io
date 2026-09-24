// Minimal GitHub REST client for publishing articles. Every write is authorized
// by GitHub against the author's token, so the site itself holds no secrets.

export const OWNER = 'nrschlies';
export const REPO = 'nrschlies.github.io';
export const BRANCH = 'main';

const API = 'https://api.github.com';

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function gh(token, path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json()).message ?? '';
    } catch {
      // non-JSON error body
    }
    throw new GitHubError(res.status, detail || `GitHub returned ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

const repoPath = `/repos/${OWNER}/${REPO}`;

// Confirms the token can push to this repo. Returns the GitHub login.
export async function verifyToken(token) {
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,255}$/.test(token)) {
    throw new GitHubError(0, "That doesn't look like a GitHub token.");
  }
  const repo = await gh(token, repoPath).catch((err) => {
    if (err.status === 401) throw new GitHubError(401, 'GitHub rejected that token (wrong, expired or revoked).');
    if (err.status === 404) throw new GitHubError(404, `This token has no access to ${OWNER}/${REPO}.`);
    throw err;
  });
  if (!repo.permissions?.push) {
    throw new GitHubError(403, `This token can't write to ${OWNER}/${REPO}.`);
  }
  const user = await gh(token, '/user').catch(() => null);
  return user?.login ?? OWNER;
}

export function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function base64ToText(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export const textToBase64 = (text) => bytesToBase64(new TextEncoder().encode(text));

// Reads a text file from the tip of the branch (not the deployed copy, which
// can lag behind by a deploy).
export async function readRepoText(token, path, ref = BRANCH) {
  const file = await gh(token, `${repoPath}/contents/${path}?ref=${encodeURIComponent(ref)}`);
  return base64ToText(file.content);
}

export async function headSha(token) {
  const ref = await gh(token, `${repoPath}/git/ref/heads/${BRANCH}`);
  return ref.object.sha;
}

// Writes all files in a single commit on top of `parentSha`. If the branch has
// moved since then, GitHub rejects the non-fast-forward update and nothing is
// changed. `files` is [{ path, base64 }].
export async function commitFiles(token, parentSha, files, message) {
  const parent = await gh(token, `${repoPath}/git/commits/${parentSha}`);

  const tree = [];
  for (const f of files) {
    const blob = await gh(token, `${repoPath}/git/blobs`, {
      method: 'POST',
      body: { content: f.base64, encoding: 'base64' },
    });
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  const newTree = await gh(token, `${repoPath}/git/trees`, {
    method: 'POST',
    body: { base_tree: parent.tree.sha, tree },
  });
  const commit = await gh(token, `${repoPath}/git/commits`, {
    method: 'POST',
    body: { message, tree: newTree.sha, parents: [parentSha] },
  });
  await gh(token, `${repoPath}/git/refs/heads/${BRANCH}`, {
    method: 'PATCH',
    body: { sha: commit.sha, force: false },
  });
  return commit.sha;
}

#!/usr/bin/env node
// Manage author accounts for the in-browser editor. Nothing here runs on the
// website; accounts only exist once src/author/users.json is committed.
//
//   npm run users -- add <username>      register or replace (prompts for token + password)
//   npm run users -- remove <username>
//   npm run users -- list

import { webcrypto as crypto } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../src/author/users.json', import.meta.url));
const REPO = 'nrschlies/nrschlies.github.io';
const ITERATIONS = 1_000_000;
const MIN_PASSWORD = 20;

const load = () => JSON.parse(readFileSync(FILE, 'utf8'));
const save = (reg) => writeFileSync(FILE, `${JSON.stringify(reg, null, 2)}\n`);
const b64 = (buf) => Buffer.from(buf).toString('base64');

function die(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

// Reads a line from the terminal without echoing it.
function secret(prompt) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(prompt);
    if (!stdin.isTTY) die('run this in an interactive terminal');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

// 25 characters from a 31-symbol alphabet (no 0/o/1/l/i): ~124 bits.
function generatePassword() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const out = [];
  while (out.length < 25) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte < 248) out.push(alphabet[byte % 31]);
  }
  return out.join('').match(/.{5}/g).join('-');
}

async function verifyToken(token) {
  const res = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
  });
  if (res.status === 401) die('GitHub rejected that token');
  if (!res.ok) die(`token has no access to ${REPO} (HTTP ${res.status})`);
  const repo = await res.json();
  if (!repo.permissions?.push) die(`token can't write to ${REPO}`);
}

async function encrypt(token, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token));
  return { salt: b64(salt), iv: b64(iv), ct: b64(ct), iterations: ITERATIONS };
}

async function add(username) {
  if (!/^[a-z0-9][a-z0-9_-]{1,31}$/.test(username ?? '')) {
    die('username must be 2–32 characters: lowercase letters, digits, - or _');
  }
  const token = (await secret('GitHub fine-grained token (hidden): ')).trim();
  await verifyToken(token);

  let password = await secret(`Password (hidden, ${MIN_PASSWORD}+ chars; Enter to generate one): `);
  let generated = false;
  if (!password) {
    password = generatePassword();
    generated = true;
  } else {
    if (password.length < MIN_PASSWORD) die(`password must be at least ${MIN_PASSWORD} characters`);
    if (new Set(password).size < 10) die('password is too repetitive; press Enter at the prompt to generate one');
    if ((await secret('Repeat password: ')) !== password) die("passwords don't match");
  }

  const reg = load();
  const replaced = username in reg.users;
  reg.users[username] = await encrypt(token, password);
  save(reg);

  console.log(`${replaced ? 'Replaced' : 'Registered'} "${username}".`);
  if (generated) console.log(`Password: ${password}\n(Shown once. Store it in your password manager.)`);
  console.log('Commit and push src/author/users.json to make the change live.');
}

function remove(username) {
  const reg = load();
  if (!(username in reg.users)) die(`no user "${username}"`);
  delete reg.users[username];
  save(reg);
  console.log(`Removed "${username}". Commit and push src/author/users.json, and revoke their token on GitHub.`);
}

const [cmd, name] = process.argv.slice(2);
if (cmd === 'add') await add(name);
else if (cmd === 'remove') remove(name);
else if (cmd === 'list') console.log(Object.keys(load().users).join('\n') || '(no users)');
else die('usage: npm run users -- add|remove|list [username]');

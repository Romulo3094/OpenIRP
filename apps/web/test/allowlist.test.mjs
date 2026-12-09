import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Recurring failure: a new public module missing from the gateway allowlist answers 404 and the app
// stays on «Comprobando tu sesión». These checks fail in CI before that reaches a browser.
const root = new URL('../', import.meta.url);
const server = readFileSync(new URL('server.mjs', root), 'utf8');
const check = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')).scripts.check;
const publicFiles = readdirSync(new URL('public/', root)).sort();
const served = new Set([...server.matchAll(/\[\s*'\/[^']*',\s*\['([^']+)',\s*'[^']+'\]\]/g)].map(match => match[1]));

test('every public file is served by the gateway allowlist', () => {
  assert.ok(served.size > 0, 'the allowlist pattern must still match server.mjs');
  assert.deepEqual(publicFiles.filter(file => !served.has(file)), []);
});

test('every allowlisted file exists, so no route points to a missing asset', () => {
  assert.deepEqual([...served].filter(file => !publicFiles.includes(file)), []);
});

test('every public script is syntax-checked by npm run check', () => {
  const scripts = publicFiles.filter(file => file.endsWith('.js'));
  assert.deepEqual(scripts.filter(file => !check.includes(`node --check public/${file}`)), []);
});

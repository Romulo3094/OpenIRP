import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi, ApiError } from '../public/api.js';

function harness(responses) {
  const calls = [];
  return { calls, api: new AccessApi(async (path, options) => {
    calls.push({ path, options });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    assert.ok(next, 'Unexpected request');
    return new Response(next.body === undefined ? null : JSON.stringify(next.body), { status: next.status ?? 200 });
  }) };
}
test('login rotates CSRF around identity change and confirms authorized organizations', async () => {
  const { api, calls } = harness([{ body: { token: 'anonymous' } }, { body: { userId: 'user' } }, { body: { token: 'authenticated' } }, { body: [{ id: 'org', name: '<script>unsafe</script>' }] }]);
  assert.equal((await api.login('user@example.test', ' Secret '))[0].id, 'org');
  assert.deepEqual(calls.map(c => c.path), ['/api/auth/csrf','/api/auth/login','/api/auth/csrf','/api/organizations']);
  assert.equal(calls[1].options.headers['X-CSRF-TOKEN'], 'anonymous');
  assert.equal(JSON.parse(calls[1].options.body).password, ' Secret ');
  for (const { options } of calls) { assert.equal(options.credentials, 'same-origin'); assert.equal(options.cache, 'no-store'); assert.equal(options.redirect, 'error'); }
});
test('incorrect credentials are never retried automatically', async () => {
  const { api, calls } = harness([{ body: { token: 'csrf' } }, { status: 401 }]);
  await assert.rejects(api.login('user@example.test', 'wrong'), e => e instanceof ApiError && e.status === 401);
  assert.equal(calls.length, 2);
});
test('missing CSRF blocks credential submission', async () => {
  const { api, calls } = harness([{ body: {} }]);
  await assert.rejects(api.login('user@example.test', 'secret'));
  assert.equal(calls.length, 1);
});
test('logout uses a fresh token and accepts empty 204', async () => {
  const { api, calls } = harness([{ body: { token: 'fresh' } }, { status: 204 }]);
  await api.logout();
  assert.equal(calls[1].options.method, 'POST');
  assert.equal(calls[1].options.headers['X-CSRF-TOKEN'], 'fresh');
});
test('network and stale-session failures propagate without inventing success', async () => {
  const offline = harness([new TypeError('offline')]);
  await assert.rejects(offline.api.organizations(), TypeError);
  const expired = harness([{ status: 401 }]);
  await assert.rejects(expired.api.organizations(), e => e.status === 401);
});
test('malformed organization responses fail closed, empty membership is valid', async () => {
  await assert.rejects(harness([{ body: [{ name: 'No ID' }] }]).api.organizations());
  assert.deepEqual(await harness([{ body: [] }]).api.organizations(), []);
});

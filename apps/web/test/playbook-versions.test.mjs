import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmVersionAction, versionCommand } from '../public/playbook-versions.js';
import { resolveRoute } from '../server.mjs';

const organizationId = '11111111-1111-4111-8111-111111111111';
const playbookId = '22222222-2222-4222-8222-222222222222';
const versionId = '33333333-3333-4333-8333-333333333333';
const otherVersion = '44444444-4444-4444-8444-444444444444';
const published = pointer => ({
  playbook: { id: playbookId, organizationId, categoryId: versionId, visibility: 'PRIVATE',
    title: 'Guía', revision: 7, currentPublishedVersionId: pointer },
  versionId, versionNumber: 1, status: 'PUBLISHED', objective: 'Objetivo', instructions: 'Revisar',
  publishedAt: '2026-11-08T13:00:00Z', reviewRequestId: otherVersion,
  steps: [], requirements: [], dependencies: []
});

test('withdrawal clears the current pointer only when retiring the current version', () => {
  for (const [before, after] of [[versionId, null], [otherVersion, otherVersion]]) {
    const snapshot = published(before);
    const command = versionCommand(snapshot, snapshot, 'withdraw', 'Retiro');
    const item = { ...snapshot, status: 'ARCHIVED',
      playbook: { ...snapshot.playbook, revision: 8, currentPublishedVersionId: after } };
    assert.equal(confirmVersionAction(item, snapshot, command), item);
    item.playbook.currentPublishedVersionId = after === null ? otherVersion : null;
    assert.throws(() => confirmVersionAction(item, snapshot, command), /no confirma/);
  }
});

test('draft from a historical version keeps its source and uses the next playbook version number', () => {
  const snapshot = { ...published(otherVersion), status: 'ARCHIVED' };
  const latest = { versionNumber: 3, status: 'PUBLISHED' };
  assert.throws(() => versionCommand(snapshot, { ...latest, status: 'IN_REVIEW' }, 'create', 'Nueva'), /disponible/);
  const command = versionCommand(snapshot, latest, 'create', ' Nueva ');
  assert.deepEqual(command.body, { sourceVersionId: versionId, expectedRevision: 7, reason: 'Nueva' });
  const item = { ...snapshot, versionId: organizationId, sourceVersionId: versionId,
    versionNumber: 4, status: 'DRAFT', publishedAt: null, reviewRequestId: null,
    playbook: { ...snapshot.playbook, revision: 8 } };
  assert.equal(confirmVersionAction(item, snapshot, command), item);
  assert.throws(() => confirmVersionAction({ ...item, versionNumber: 2 }, snapshot, command), /no confirma/);
});

test('version list, detail, creation and withdrawal expose exact private routes', () => {
  const url = path => new URL(path, 'https://localhost');
  const root = '/api/organizations/' + organizationId + '/playbooks/' + playbookId + '/versions';
  assert.equal(resolveRoute(url(root + '?afterNumber=50&limit=50')), 'GET');
  assert.equal(resolveRoute(url(root + '?afterNumber=2147483648')), null);
  assert.equal(resolveRoute(url(root + '?afterNumber=0'), 'POST'), null);
  assert.equal(resolveRoute(url(root), 'POST'), 'POST');
  assert.equal(resolveRoute(url(root + '/' + versionId)), 'GET');
  assert.equal(resolveRoute(url(root + '/' + versionId + '/withdrawals')), 'POST');
});

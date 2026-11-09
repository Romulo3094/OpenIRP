import test from 'node:test';
import assert from 'node:assert/strict';
import { cloneCommand, confirmClone } from '../public/playbook-clones.js';
import { resolveRoute } from '../server.mjs';

const organization = '11111111-1111-4111-8111-111111111111';
const foreign = '22222222-2222-4222-8222-222222222222';
const id = '33333333-3333-4333-8333-333333333333';
const version = '44444444-4444-4444-8444-444444444444';
const category = '55555555-5555-4555-8555-555555555555';
const snapshot = () => ({
  playbook: { id, organizationId: null, visibility: 'PUBLIC', title: 'Guía', categoryId: category,
    revision: 5, currentPublishedVersionId: version },
  status: 'PUBLISHED', versionId: version, versionNumber: 3, publishedAt: '2026-11-08T12:00:00Z',
  objective: 'Contener', instructions: 'Verificar', steps: [], dependencies: [], requirements: []
});

test('clone targets the active organization and binds the current source revision', () => {
  const source = snapshot();
  const command = cloneCommand(source, organization, ' Motivo ');
  assert.equal(command.path, '/api/organizations/' + organization + '/playbooks/clones');
  assert.deepEqual(command.body, { sourcePlaybookId: id, sourceVersionId: version, expectedSourceRevision: 5, reason: 'Motivo' });
  source.playbook.visibility = 'PRIVATE';
  source.playbook.organizationId = foreign;
  assert.throws(() => cloneCommand(source, organization, 'Motivo'));
  source.playbook.organizationId = organization;
  source.playbook.currentPublishedVersionId = category;
  assert.throws(() => cloneCommand(source, organization, 'Motivo'));
});

test('clone receipt confirms a new private draft and the exact source content', () => {
  const source = snapshot();
  const clone = {
    ...source, status: 'DRAFT', versionId: foreign, versionNumber: 1, publishedAt: null, reviewRequestId: null,
    playbook: { ...source.playbook, id: category, organizationId: organization, visibility: 'PRIVATE',
      revision: 1, currentPublishedVersionId: null, sourceVersionId: version, sourceRevision: 5 }
  };
  assert.equal(confirmClone(clone, organization, source), clone);
  assert.throws(() => confirmClone({ ...clone, instructions: 'Contenido distinto' }, organization, source));
  clone.playbook.sourceRevision = 4;
  assert.throws(() => confirmClone(clone, organization, source));
});

test('gateway admits private clone writes and origin reads in their exact scope', () => {
  const route = (path, method) => resolveRoute(new URL(path, 'https://localhost'), method);
  const root = '/api/organizations/' + organization + '/playbooks';
  assert.equal(route(root + '/clones', 'POST'), 'POST');
  assert.equal(route(root + '/clones?force=true', 'POST'), null);
  assert.equal(route(root + '/' + id + '/origin', 'GET'), 'GET');
  assert.equal(route('/api/platform/playbooks/clones', 'POST'), undefined);
});

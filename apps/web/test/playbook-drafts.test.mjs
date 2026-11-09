import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { confirmDraftSave, draftPage, validateDraftContent } from '../public/playbook-drafts.js';
import { resolveRoute } from '../server.mjs';

const org = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const id = '33333333-3333-4333-8333-333333333333';
const version = '44444444-4444-4444-8444-444444444444';
const category = '55555555-5555-4555-8555-555555555555';
const step = (code, position) => ({ code, position, phase: 'Contención', instructions: 'Revisar alerta',
  isRequired: true, requiresApproval: false, requiresEvidence: true });
const graph = () => ({
  title: 'Guía', categoryId: category, objective: 'Contener', instructions: 'Revisar',
  steps: [step('VERIFY', 1), step('CONTAIN', 2)],
  dependencies: [{ predecessorCode: 'VERIFY', successorCode: 'CONTAIN' }],
  requirements: [{ capabilityId: other, stepCode: 'VERIFY', level: 'Required' }]
});
const summary = () => ({ id, organizationId: org, categoryId: category, visibility: 'PRIVATE',
  title: 'Guía', revision: 1, currentPublishedVersionId: null });
const detail = () => ({
  playbook: summary(), versionId: version, versionNumber: 1, status: 'DRAFT',
  objective: 'Contener', instructions: 'Revisar',
  steps: [{ ...step('VERIFY', 1), id: category }, { ...step('CONTAIN', 2), id: other }],
  dependencies: [{ id, predecessorId: category, successorId: other }],
  requirements: [{ id, capabilityId: other, stepId: category, level: 'Required' }]
});

test('private authoring list admits unpublished playbooks and rejects foreign rows', () => {
  const page = { items: [summary()], nextSkip: null };
  assert.equal(draftPage(page, org, 0), page);
  assert.throws(() => draftPage(page, other, 0));
});

test('draft graph rejects cycles and dangling references after a step is removed', () => {
  const content = graph();
  assert.equal(validateDraftContent(content), content);
  content.dependencies.push({ predecessorCode: 'CONTAIN', successorCode: 'VERIFY' });
  assert.throws(() => validateDraftContent(content), /ciclo/);
  content.dependencies.pop();
  content.steps.shift();
  assert.throws(() => validateDraftContent(content), /existentes/);
});

test('draft graph rejects duplicate step positions and requirements', () => {
  const content = graph();
  content.steps[1].position = 1;
  assert.throws(() => validateDraftContent(content), /únicos/);
  content.steps[1].position = 2;
  content.requirements.push({ ...content.requirements[0], level: 'Recommended' });
  assert.throws(() => validateDraftContent(content), /repetida/);
});

test('receipt must confirm the same graph, version, organization and next revision', () => {
  const base = detail();
  const saved = detail();
  assert.equal(confirmDraftSave(saved, org, null, graph()), saved);
  saved.playbook.revision = 2;
  saved.steps.reverse();
  assert.equal(confirmDraftSave(saved, org, base, graph()), saved);
  assert.throws(() => confirmDraftSave(saved, other, base, graph()));
  saved.steps[0].requiresEvidence = false;
  assert.throws(() => confirmDraftSave(saved, org, base, graph()), /no confirma/);
  saved.steps[0].requiresEvidence = true;
  saved.versionId = other;
  assert.throws(() => confirmDraftSave(saved, org, base, graph()), /no confirma/);
});

test('a draft write whose scope changes during CSRF refresh is never sent', async () => {
  let release;
  const calls = [];
  const api = new AccessApi(path => {
    calls.push(path);
    return new Promise(resolve => { release = resolve; });
  });
  let current = true;
  const pending = api.jsonCommand('/api/organizations/' + org + '/playbooks', 'POST', { content: graph() }, () => current);
  current = false;
  release({ ok: true, status: 200, json: async () => ({ token: 'test' }) });
  await assert.rejects(pending, /context changed/);
  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('gateway exposes scoped drafts and active references through exact methods', () => {
  const route = (path, method) => resolveRoute(new URL(path, 'https://localhost'), method);
  const root = '/api/organizations/' + org + '/playbooks';
  assert.equal(route(root + '?skip=50&limit=50'), 'GET');
  assert.equal(route(root, 'POST'), 'POST');
  assert.equal(route(root + '?skip=0', 'POST'), null);
  assert.equal(route(root + '/' + id), 'GET');
  assert.equal(route(root + '/' + id + '/draft', 'PUT'), 'PUT');
  assert.equal(route(root + '/' + id + '/draft?force=true', 'PUT'), null);
  assert.equal(route(root + '/' + id + '/versions'), 'GET');
  assert.equal(route('/api/platform/playbooks', 'POST'), undefined);
  assert.equal(route('/api/catalogs/capabilities?skip=0&limit=100'), 'GET');
  assert.equal(route('/api/catalogs/capabilities?includeInactive=true'), null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmReview, reviewCommand, validateReviewHistory } from '../public/playbook-reviews.js';
import { resolveRoute } from '../server.mjs';

const organization = '11111111-1111-4111-8111-111111111111';
const playbook = '22222222-2222-4222-8222-222222222222';
const version = '33333333-3333-4333-8333-333333333333';
const request = '44444444-4444-4444-8444-444444444444';
const step = '55555555-5555-4555-8555-555555555555';
const base = (status = 'DRAFT') => ({
  playbook: { id: playbook, organizationId: organization, categoryId: step, visibility: 'PRIVATE',
    title: 'Guía', revision: 7, currentPublishedVersionId: null },
  versionId: version, versionNumber: 1, status, objective: 'Verificar', instructions: 'Revisar',
  reviewRequestId: status === 'DRAFT' ? null : request,
  steps: [{ id: step, code: 'VERIFY', position: 1, phase: 'Análisis', instructions: 'Verificar',
    isRequired: true, requiresApproval: false, requiresEvidence: true }],
  dependencies: [], requirements: []
});

test('submission uses the saved version and revision and requires at least one step', () => {
  const draft = base();
  const command = reviewCommand(draft, { reason: ' Revisar ' });
  assert.equal(command.method, 'POST');
  assert.match(command.path, new RegExp(version + '/review-requests$'));
  assert.deepEqual(command.body, { reason: 'Revisar', expectedRevision: 7 });
  draft.steps = [];
  assert.throws(() => reviewCommand(draft, { reason: 'Revisar' }), /al menos un paso/);
});

test('decision keeps the exact request identity and requires a declared approval relationship', () => {
  const pending = base('IN_REVIEW');
  const fields = { decision: 'publish', reason: 'Aprobar', justification: 'Revisión excepcional' };
  assert.throws(() => reviewCommand(pending, fields), /quién solicitó/);
  const independent = reviewCommand(pending, { ...fields, relationship: 'other' });
  assert.match(independent.path, new RegExp(request + '$'));
  assert.equal(independent.body.selfApprovalJustification, null);
  assert.equal(independent.body.selfApproval, false);
  assert.throws(() => reviewCommand(pending, { ...fields, relationship: 'self', justification: ' ' }), /justificación/);
  const self = reviewCommand(pending, { ...fields, relationship: 'self' });
  assert.equal(self.body.selfApproval, true);
  assert.equal(self.body.selfApprovalJustification, fields.justification);
  const rejection = reviewCommand(pending, { ...fields, decision: 'reject', relationship: 'self' });
  assert.equal(rejection.body.publish, false);
  assert.equal(rejection.body.selfApproval, false);
  assert.equal(rejection.body.selfApprovalJustification, null);
});

test('a publication receipt must preserve content and confirm pointer, request and revision', () => {
  const pending = base('IN_REVIEW');
  const command = reviewCommand(pending, { decision: 'publish', reason: 'Aprobar', relationship: 'other' });
  const receipt = base('PUBLISHED');
  receipt.publishedAt = '2026-11-08T13:00:00Z';
  receipt.playbook.currentPublishedVersionId = version;
  receipt.playbook.revision = 8;
  assert.equal(confirmReview(receipt, pending, command), receipt);
  assert.throws(() => confirmReview({ ...receipt, reviewRequestId: step }, pending, command), /no confirma/);
  assert.throws(() => confirmReview({ ...receipt, objective: 'Otro objetivo' }, pending, command), /no confirma/);
  receipt.playbook.currentPublishedVersionId = null;
  assert.throws(() => confirmReview(receipt, pending, command), /no confirma/);
});

test('history rejects events beyond the snapshot and mislabelled self approval', () => {
  const item = { id: step, versionId: version, requestId: request, action: 'PUBLISHED',
    actorUserId: organization, revision: 8, reason: 'QA', occurredAt: '2026-11-08T13:00:00Z',
    selfApproval: true, selfApprovalJustification: 'QA' };
  assert.equal(validateReviewHistory([item], 7, 8)[0], item);
  assert.throws(() => validateReviewHistory([item], 7, 7), /posterior/);
  assert.throws(() => validateReviewHistory([{ ...item, action: 'REJECTED' }], 7, 8), /inválido/);
});

test('gateway routes review commands only for scoped private versions and validates cursors', () => {
  const root = '/api/organizations/' + organization + '/playbooks/' + playbook;
  const target = root + '/versions/' + version + '/review-requests';
  const route = path => resolveRoute(new URL(path, 'https://localhost'));
  assert.equal(route(target), 'POST');
  assert.equal(route(target + '/' + request), 'PUT');
  assert.equal(route(target + '?force=true'), null);
  assert.equal(route(root + '/reviews?afterRevision=7&limit=50'), 'GET');
  assert.equal(route(root + '/reviews?limit=50&limit=50'), null);
  assert.equal(route('/api/platform/playbooks/' + playbook + '/versions/' + version + '/review-requests'), undefined);
  assert.equal(route('/api/platform/playbooks/' + playbook + '/versions/' + version + '/withdrawals'), undefined);
});

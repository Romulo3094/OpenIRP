import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoute } from '../server.mjs';
import { assistanceRoot, decisionBody, generationBody } from '../public/incident-ai-api.js';

const id = n => '11111111-1111-4111-8111-' + String(n).padStart(12, '0');
const item = { organizationId: id(1), id: id(2), revision: 4 };
const source = { id: id(3), currentPublishedVersionId: id(4), revision: 2 };
const context = { kind: 'PROPOSE_PLAYBOOK', incidentId: item.id, incidentRevision: 4, playbookId: source.id,
  versionId: source.currentPublishedVersionId, playbookRevision: 2, contextToken: 'proposal-snapshot',
  input: { schemaVersion: 'proposal-test' }, authorizesExecution: false, authorizesPublication: false };
const scope = { mode: 'proposal', source, context };

test('proposal generation binds the published version and incident revision without sending user narrative', () => {
  assert.deepEqual(generationBody(item, scope, ' Revisión '), { expectedIncidentRevision: 4, expectedContext: 'proposal-snapshot',
    expectedPlaybookRevision: 2, playbookId: source.id, versionId: source.currentPublishedVersionId, reason: 'Revisión' });
  assert.throws(() => generationBody(item, { ...scope, source: { ...source, currentPublishedVersionId: id(8) } }, 'Revisión'));
  assert.throws(() => generationBody({ ...item, revision: 5 }, scope, 'Revisión'));
});

test('historical suggestions may be rejected but cannot be accepted or converted', () => {
  const result = { outcome: 'VALID', isCurrent: false, sourceRevision: 2, contextToken: 'proposal-snapshot',
    decisionContext: { incidentRevision: 5, riskContextToken: 'risk-current', canConvert: true, canReject: true } };
  assert.throws(() => decisionBody(scope, result, 'convert', 'QA'));
  assert.deepEqual(decisionBody(scope, result, 'reject', 'QA'),
    { expectedIncidentRevision: 5, expectedRiskContext: 'risk-current', reason: 'QA' });
  const task = { outcome: 'VALID', isCurrent: true, reviewContext: { incidentRevision: 5, executionRevision: 3, contextToken: 'risk-current', canAccept: true } };
  assert.equal(decisionBody({ mode: 'adapt' }, task, 'accept', 'QA').expectedExecutionRevision, 3);
  assert.throws(() => decisionBody({ mode: 'adapt' }, { ...task, isCurrent: false }, 'accept', 'QA'));
});

test('gateway permits only scoped inference and the exact proposal context query', () => {
  const incident = assistanceRoot(item, null, null);
  const task = assistanceRoot(item, id(5), id(6));
  const route = (path, method) => resolveRoute(new URL('https://localhost:7744' + path), method);
  assert.equal(route(task + '/adaptation', 'POST'), 'POST');
  assert.equal(route(task + '/adaptation?force=1', 'POST'), null);
  assert.equal(route(incident + '/summaries?skip=0&limit=50', 'GET'), 'GET');
  assert.equal(route(incident + '/summaries?skip=0', 'POST'), null);
  assert.equal(route(incident + '/playbook-proposal-context?playbook=' + source.id + '&version=' + source.currentPublishedVersionId), 'GET');
  assert.equal(route(incident + '/playbook-proposal-context?playbook=' + source.id + '&playbook=' + source.id), null);
  assert.equal(route(incident + '/playbook-proposals/' + id(7) + '/publish', 'POST'), undefined);
});


test('oversized proposal context explains the limit instead of asking for repeated refreshes', async () => {
  const { aiMethods } = await import('../public/incident-ai.js');
  let state;
  aiMethods.aiFailure.call({ emit: next => { state = next; } },
    { status: 409, code: 'ai_context_too_large' }, { mode: 'proposal', context: null }, 'No se pudo consultar la versión.');
  assert.match(state.ai.message, /plantilla supera el tamaño/i);
  assert.match(state.ai.message, /flujo manual/);
  assert.match(state.ai.message, /actualizar no reduce/i);
  assert.equal(state.ai.busy, false);
  assert.equal(state.ai.context, null);
});

test('context size error cannot hide access denial', async () => {
  const { aiMethods } = await import('../public/incident-ai.js');
  let state;
  aiMethods.aiFailure.call({ emit: next => { state = next; } },
    { status: 403, code: 'ai_context_too_large' }, { mode: 'proposal', context: {} }, 'Fallback');
  assert.match(state.ai.message, /rol o asignación/);
  assert.equal(state.ai.context, null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmExecutionStart, startExecutionBody, validateRecommendations } from '../public/incident-executions.js';
import { resolveRoute } from '../server.mjs';

const uuid = suffix => '11111111-1111-4111-8111-' + String(suffix).padStart(12, '0');
const incident = { id: uuid(1), organizationId: uuid(2), categoryId: uuid(3), status: 'IN_RESPONSE', revision: 7 };

test('recommendation receipt binds tenant, incident, revision and never authorizes execution', () => {
  const result = { organizationId: incident.organizationId, incidentId: incident.id, incidentRevision: 7,
    ruleVersion: 'category-capabilities-v1', authorizesExecution: false,
    items: [{ playbookId: uuid(4), versionId: uuid(5), versionNumber: 1, playbookRevision: 3,
      title: 'Guía', visibility: 'PUBLIC', requiredCoverage: 'Unknown', rank: 1,
      requirements: [{ capabilityId: uuid(6), code: 'BACKUPS', stepId: null, level: 'Required', coverage: 'Unknown', availability: 'Unknown' }] }] };
  assert.equal(validateRecommendations(result, incident), result);
  for (const patch of [{ organizationId: uuid(99) }, { incidentId: uuid(99) }, { incidentRevision: 8 },
    { authorizesExecution: true }, { items: [...result.items, ...result.items] }]) {
    assert.throws(() => validateRecommendations({ ...result, ...patch }, incident));
  }
  for (const patch of [{ rank: 2 }, { visibility: 'OTHER' }, { requiredCoverage: 'Safe' },
    { requirements: [{ ...result.items[0].requirements[0], availability: 'Low' }] }]) {
    assert.throws(() => validateRecommendations({ ...result, items: [{ ...result.items[0], ...patch }] }, incident));
  }
});

test('gateway exposes recommendation reads only for exact scoped path and GET', () => {
  const base = `/api/organizations/${incident.organizationId}/incidents/${incident.id}/playbook-recommendations`;
  const route = (path, method) => resolveRoute(new URL(path, 'https://localhost'), method);
  assert.equal(route(base, 'GET'), 'GET');
  assert.equal(route(base, 'POST'), null);
  assert.equal(route(base + '?force=true', 'GET'), null);
  assert.equal(route(base.replace(incident.id, 'invalid'), 'GET'), undefined);
});
const steps = [1, 2].map(position => ({
  id: uuid(position + 7), code: 'STEP' + position, position, phase: 'Análisis', instructions: 'Validar',
  isRequired: true, requiresApproval: false, requiresEvidence: true
}));
const source = {
  playbook: { id: uuid(4), organizationId: incident.organizationId, visibility: 'PRIVATE',
    categoryId: incident.categoryId, title: 'Guía', revision: 3, currentPublishedVersionId: uuid(5) },
  versionId: uuid(5), versionNumber: 2, status: 'PUBLISHED', publishedAt: '2026-11-08T13:00:00Z',
  objective: 'Contener', instructions: 'Validar', steps,
  dependencies: [{ id: uuid(7), predecessorId: steps[0].id, successorId: steps[1].id }],
  requirements: []
};
function receipt() {
  const tasks = steps.map((step, index) => ({
    ...step, id: uuid(index + 10), stepId: step.id, status: 'PENDING', changedAtRevision: 1,
    assignedMembershipId: null, completionEvidenceId: null
  }));
  return { id: uuid(12), organizationId: incident.organizationId, incidentId: incident.id,
    playbookId: source.playbook.id, versionId: source.versionId, versionTitle: source.playbook.title,
    versionNumber: source.versionNumber, versionStatus: 'PUBLISHED', status: 'IN_PROGRESS',
    revision: 1, incidentRevision: 8, createdAt: '2026-11-08T13:00:00Z', tasks,
    dependencies: [{ predecessorTaskId: tasks[0].id, successorTaskId: tasks[1].id }], requirements: [] };
}

test('execution start binds both revisions and rejects a mismatched category or tenant', () => {
  assert.deepEqual(startExecutionBody(incident, source, ' Inicio '), {
    playbookId: uuid(4), versionId: uuid(5), expectedPlaybookRevision: 3, expectedIncidentRevision: 7, reason: 'Inicio'
  });
  assert.throws(() => startExecutionBody({ ...incident, categoryId: uuid(90) }, source, 'Inicio'));
  assert.throws(() => startExecutionBody({ ...incident, organizationId: uuid(90) }, source, 'Inicio'));
  assert.throws(() => startExecutionBody({ ...incident, status: 'RESOLVED' }, source, 'Inicio'));
});

test('start receipt requires pending tasks and the reviewed dependency direction', () => {
  const run = receipt();
  assert.equal(confirmExecutionStart(run, incident, source), run);
  assert.throws(() => confirmExecutionStart({ ...run, incidentRevision: 9 }, incident, source));
  run.dependencies = [{ predecessorTaskId: run.tasks[1].id, successorTaskId: run.tasks[0].id }];
  assert.throws(() => confirmExecutionStart(run, incident, source));
});

test('gateway admits scoped execution start and consult, with exact task routes', () => {
  const base = '/api/organizations/' + incident.organizationId + '/incidents/' + incident.id + '/executions';
  const route = (path, method) => resolveRoute(new URL(path, 'https://localhost'), method);
  assert.equal(route(base, 'POST'), 'POST');
  assert.equal(route(base + '?skip=0', 'POST'), null);
  assert.equal(route(base + '?skip=0&limit=50', 'GET'), 'GET');
  assert.equal(route(base + '?limit=50&limit=50', 'GET'), null);
  assert.equal(route(base + '/' + uuid(12), 'GET'), 'GET');
  assert.equal(route(base + '/' + uuid(12) + '/tasks/' + uuid(10) + '/state', 'PUT'), 'PUT');
  assert.equal(route(base + '/' + uuid(12) + '/tasks/' + uuid(10) + '/state?force=true', 'PUT'), null);
});

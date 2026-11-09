import test from 'node:test';
import assert from 'node:assert/strict';
import { executionControlOptions, executionControlCommand } from '../public/execution-controls.js';
import { resolveRoute } from '../server.mjs';

const id = n => '11111111-1111-4111-8111-' + String(n).padStart(12, '0');
const incident = { id: id(1), organizationId: id(2), status: 'IN_RESPONSE', revision: 8 };
const task = { id: id(4), status: 'PENDING', assignedMembershipId: id(5), requiresApproval: true };
const predecessor = { id: id(6), status: 'SKIPPED' };
const run = { id: id(3), incidentId: incident.id, organizationId: incident.organizationId,
  status: 'IN_PROGRESS', versionStatus: 'PUBLISHED', revision: 5, incidentRevision: 8, tasks: [task, predecessor],
  dependencies: [{ successorTaskId: task.id, predecessorTaskId: predecessor.id }] };
const request = { id: id(7), action: 'REQUESTED', assignedMembershipId: task.assignedMembershipId, executionRevision: 5, incidentRevision: 8 };
const edge = { kind: 'dependency', taskId: task.id, predecessor: predecessor.id, complete: true, rows: [request] };

test('an exception decision is tied to the exact dependency and revisions; omission has a different outcome', () => {
  const fields = { action: 'approve', relationship: 'self', reason: 'Control humano', justification: 'Revisión explícita' };
  const command = executionControlCommand(incident, run, edge, fields);
  assert.ok(command.path.endsWith('/dependencies/' + predecessor.id + '/exceptions/' + request.id + '/decision'));
  assert.equal(command.taskStatus, null);
  assert.equal(command.body.selfApproval, true);
  assert.equal(executionControlCommand(incident, run, { ...edge, kind: 'skip' }, fields).taskStatus, 'SKIPPED');
  assert.throws(() => executionControlCommand(incident, run, edge, { ...fields, justification: '' }), /justificación/);
  const newer = { ...run, incidentRevision: 9 };
  assert.deepEqual(executionControlOptions({ ...incident, revision: 9 }, newer, edge), ['request']);
});

test('normal completion requires resolved tasks, and an active hold requires its own decision', () => {
  const control = { kind: 'finish', complete: true, security: { currentHold: null } };
  assert.deepEqual(executionControlOptions(incident, run, control), ['cancel']);
  const ready = { ...run, tasks: [{ ...task, status: 'COMPLETED' }, predecessor] };
  assert.deepEqual(executionControlOptions(incident, ready, control), ['complete', 'cancel']);
  const held = { currentHold: { id: id(8) }, continuityAuthorized: false };
  assert.deepEqual(executionControlOptions(incident, ready, { ...control, security: held }), []);
  const command = executionControlCommand(incident, ready, { ...control, kind: 'security', security: held },
    { action: 'securityCancel', reason: 'Contención' });
  assert.ok(command.path.endsWith('/security-holds/' + id(8) + '/decision'));
  assert.equal(command.body.continue, false);
});

test('gateway accepts scoped control routes with bounded history and denies unrelated or ambiguous routes', () => {
  const root = '/api/organizations/' + incident.organizationId + '/incidents/' + incident.id + '/executions/' + run.id;
  const url = path => new URL('https://localhost:8443' + root + path);
  assert.equal(resolveRoute(url('/events?afterRevision=5&limit=100')), 'GET');
  assert.equal(resolveRoute(url('/events?afterRevision=1&afterRevision=2')), null);
  assert.equal(resolveRoute(url('/events?limit=101')), null);
  assert.equal(resolveRoute(url('/completion'), 'POST'), 'POST');
  assert.equal(resolveRoute(url('/completion?force=true'), 'POST'), null);
  assert.equal(resolveRoute(url('/tasks/not-an-id/approvals'), 'POST'), undefined);
  assert.equal(resolveRoute(url('/operational-reviews')), 'GET');
});

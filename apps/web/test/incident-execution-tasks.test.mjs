import test from 'node:test';
import assert from 'node:assert/strict';
import { executionTaskCommand, confirmTaskChange } from '../public/incident-execution-tasks.js';

const id = n => '11111111-1111-4111-8111-' + String(n).padStart(12, '0');
const incident = { id: id(1), organizationId: id(2), status: 'IN_RESPONSE', revision: 4 };
const task = { id: id(6), stepId: id(7), code: 'VERIFY', position: 1, phase: 'Analizar', instructions: 'Verificar',
  status: 'PENDING', assignedMembershipId: id(8), completionEvidenceId: null, changedAtRevision: 1,
  isRequired: true, requiresApproval: false, requiresEvidence: true };
const run = { id: id(3), incidentId: incident.id, organizationId: incident.organizationId, playbookId: id(4),
  versionId: id(5), versionNumber: 1, versionTitle: 'Guía', versionStatus: 'PUBLISHED', status: 'IN_PROGRESS',
  revision: 1, incidentRevision: 4, createdAt: '2026-11-08T13:00:00Z',
  tasks: [task], dependencies: [], requirements: [] };

test('a state change is bound to the incident, execution and task and cannot skip or complete without evidence', () => {
  const active = { ...run, tasks: [{ ...task, status: 'IN_PROGRESS' }] };
  const editor = { id: task.id, mode: 'state', evidenceRows: [{ id: id(9) }] };
  const fields = { reason: ' Avance ', evidence: '', target: 'Completed' };
  assert.throws(() => executionTaskCommand(incident, active, editor, fields), /evidencia/);
  assert.throws(() => executionTaskCommand(incident, active, editor, { ...fields, target: 'Skipped' }), /estado/);
  const command = executionTaskCommand(incident, active, editor, { ...fields, evidence: id(9) });
  assert.deepEqual(command.body, { expectedIncidentRevision: 4, expectedExecutionRevision: 1,
    reason: 'Avance', targetState: 'Completed', completionEvidenceId: id(9) });
  assert.throws(() => executionTaskCommand({ ...incident, revision: 5 }, active, editor, fields), /Consulta/);
});

test('assignment verifies the selected member and rejects a misleading receipt', () => {
  const editor = { id: task.id, mode: 'assignment', candidates: [{ membershipId: id(10) }] };
  assert.throws(() => executionTaskCommand(incident, run, editor, { reason: 'Asignar', assignee: id(11) }), /responsable/);
  const command = executionTaskCommand(incident, run, editor, { reason: 'Asignar', assignee: id(10) });
  const confirmed = { ...run, revision: 2, incidentRevision: 5,
    tasks: [{ ...task, assignedMembershipId: id(10), changedAtRevision: 2 }] };
  assert.equal(confirmTaskChange(confirmed, run, command), confirmed);
  assert.throws(() => confirmTaskChange({ ...confirmed, tasks: [{ ...confirmed.tasks[0], status: 'BLOCKED' }] }, run, command));
  assert.throws(() => confirmTaskChange({ ...confirmed, versionId: id(11) }, run, command));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoute } from '../server.mjs';
import { evidencePage, registration, reviewCommand, taskEvidence } from '../public/incident-evidence-api.js';

const id = n => '11111111-1111-4111-8111-' + String(n).padStart(12, '0');
const incident = { organizationId: id(1), id: id(2), revision: 8 };
const row = { organizationId: id(1), incidentId: id(2), id: id(3), executionId: id(4), taskId: id(5),
  kind: 'TEXT', status: 'ACTIVE', classification: 'RESTRICTED', revision: 1, title: 'Respaldo', content: null, createdAt: '2026-11-08T18:00:00Z' };
const run = { id: row.executionId, tasks: [{ id: row.taskId, status: 'COMPLETED', completionEvidenceId: row.id }] };
const fields = { kind: 'Evidence', decision: 'accept', relationship: 'self', method: 'Cotejo', assessment: 'Suficiente', reason: 'Cierre', justification: 'Asignación vigente' };

test('evidence from another incident or task cannot populate the picker or supply a completion review', async () => {
  const api = { request: async () => ({ items: [{ ...row, incidentId: id(10) }], nextSkip: null }) };
  await assert.rejects(evidencePage(api, incident), /no coincide/);
  assert.deepEqual(taskEvidence([row, { ...row, id: id(8), status: 'WITHDRAWN' }, { ...row, id: id(9), taskId: id(7) }], run.id, row.taskId), [row]);
  const page = { contextToken: 'snapshot' };
  assert.equal(reviewCommand(incident, run, row, page, fields).expectedContext, 'snapshot');
  assert.throws(() => reviewCommand(incident, run, { ...row, id: id(8) }, page, fields), /completar/);
  assert.throws(() => reviewCommand(incident, run, row, page, { ...fields, relationship: '' }), /campos/);
});

test('references cannot carry credentials, and the gateway confines uploads and downloads to scoped paths', () => {
  assert.throws(() => registration(incident, null,
    { kind: 'Reference', classification: 'Internal', title: 'QA', reason: 'QA', content: 'https://user:password@example.test/' }), /credenciales/);
  const path = '/api/organizations/' + incident.organizationId + '/incidents/' + incident.id + '/evidence';
  const url = (suffix = '') => new URL('https://localhost:7744' + path + suffix);
  assert.equal(resolveRoute(url('/files'), 'POST'), 'POST');
  assert.equal(resolveRoute(url('/files?force=1'), 'POST'), null);
  assert.equal(resolveRoute(url('/' + row.id + '/file/download')), 'GET');
  assert.equal(resolveRoute(url('/' + row.id + '/file/download?name=evil')), null);
  assert.equal(resolveRoute(url('?limit=1&limit=2')), null);
  assert.equal(resolveRoute(url('/' + row.id + '/file/purge'), 'POST'), undefined);
});

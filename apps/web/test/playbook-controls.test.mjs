import test from 'node:test';
import assert from 'node:assert/strict';
import { checkStepControls, controlDetail, controlText, stepsWithoutControl, validStepControls } from '../public/playbook-controls.js';
import { confirmDraftSave, draftContent, sameDraftContent, validateDraftContent } from '../public/playbook-drafts.js';
import { reviewCommand } from '../public/playbook-reviews.js';
import { validateVersionGraph } from '../public/playbooks.js';
import { comparePlaybookContent } from '../public/change-comparison.js';

const id = n => `${n}1111111-1111-4111-8111-111111111111`;
const control = (changes = {}) => ({ text: 'Comprobar la identidad del titular', beforeAction: 'restituir el acceso', source: 'Guía sintética', terms: ['identidad'], ...changes });
const step = (changes = {}) => ({ code: 'RECOVER', position: 1, phase: 'Recuperación', instructions: 'Restituir acceso', isRequired: true, requiresApproval: true, requiresEvidence: true, controls: [control()], ...changes });
const detail = (changes = {}) => ({
  playbook: { id: id(1), organizationId: id(2), categoryId: id(3), visibility: 'PRIVATE', title: 'Guía', revision: 1, currentPublishedVersionId: null },
  versionId: id(4), versionNumber: 1, status: 'DRAFT', objective: 'Objetivo', instructions: 'Instrucciones', reviewRequestId: null,
  steps: [{ ...step(), id: id(5), ...changes }], dependencies: [], requirements: []
});
const content = steps => ({ title: 'Guía', categoryId: id(3), objective: 'Objetivo', instructions: 'Instrucciones', steps, dependencies: [], requirements: [] });

test('controls are trimmed and their errors name the control and field', () => {
  assert.deepEqual(checkStepControls([control({ text: ' Comprobar la identidad ', terms: [' identidad ', ''] })], 'A'), [control({ text: 'Comprobar la identidad' })]);
  assert.equal(checkStepControls([control({ text: 'Verificar las cuentas relacionadas', terms: ['cuenta relacionada'] })], 'A').length, 1);
  for (const [change, field] of [[{ text: ' ' }, 'text'], [{ text: 'identidad\nESTADO' }, 'text'], [{ text: 'Comprobar la identidad 🔒' }, 'text'], [{ beforeAction: '' }, 'beforeAction'],
    [{ source: '<b>' }, 'source'], [{ terms: [''] }, 'terms'], [{ terms: ['respaldo'] }, 'terms'], [{ terms: ['identidad', 'Identidad'] }, 'terms'],
    [{ text: 'Verificar equipos', terms: ['equipos,'] }, 'terms']]) {
    assert.throws(() => checkStepControls([control({ text: 'Revisar la MFA', terms: ['MFA'] }), control(change)], 'A'), error => error.control === 1 && error.field === field);
  }
  assert.throws(() => checkStepControls([control(), control()], 'A'), /repetido/);
  assert.throws(() => checkStepControls(['a', 'b', 'c', 'd'].map(x => control({ text: `identidad ${x}` })), 'A'), /hasta 3/);
});

test('draft validation locates a control error in its step', () => {
  assert.throws(() => validateDraftContent(content([step({ controls: [control({ source: '' })] })])),
    error => error.section === 'steps' && error.rowIndex === 0 && error.control === 0 && error.field === 'source');
  assert.deepEqual(validateDraftContent(content([step({ controls: undefined })])).steps[0].controls, []);
});

test('the saved draft must confirm the same controls', () => {
  assert.ok(confirmDraftSave(detail(), id(2), null, content([step()])));
  assert.throws(() => confirmDraftSave(detail({ controls: [] }), id(2), null, content([step()])), /no confirma/);
  assert.throws(() => confirmDraftSave(detail({ controls: [control({ beforeAction: 'otra acción' })] }), id(2), null, content([step()])), /no confirma/);
  assert.ok(sameDraftContent(draftContent(detail({ controls: undefined })), draftContent(detail({ controls: [] }))));
});

test('versions without controls remain readable and malformed controls are refused', () => {
  assert.ok(validateVersionGraph(detail({ controls: undefined }))); assert.ok(validateVersionGraph(detail({ controls: [] })));
  for (const controls of [null, {}, [control({ terms: 'identidad' })], [control({ text: '' })], Array(4).fill(control())]) {
    assert.equal(validStepControls(controls), false); assert.throws(() => validateVersionGraph(detail({ controls })));
  }
});

test('approval steps without a control cannot be submitted or published, but can be returned', () => {
  assert.deepEqual(stepsWithoutControl([step(), step({ code: 'B', controls: [] }), step({ code: 'C', requiresApproval: false, controls: [] })]), ['B']);
  assert.equal(reviewCommand(detail(), { reason: 'Revisar' }).status, 'IN_REVIEW');
  assert.throws(() => reviewCommand(detail({ controls: [] }), { reason: 'Revisar' }), /Falta en: RECOVER/);
  const pending = { ...detail({ controls: [] }), status: 'IN_REVIEW', reviewRequestId: id(6) };
  assert.throws(() => reviewCommand(pending, { reason: 'Publicar', decision: 'publish', relationship: 'other' }), /Falta en/);
  assert.equal(reviewCommand(pending, { reason: 'Devolver', decision: 'reject' }).status, 'DRAFT');
});

test('version comparison reports control changes as readable text', () => {
  const rows = comparePlaybookContent(content([step({ controls: undefined })]), content([step()]));
  assert.deepEqual(rows.map(r => [r.label, r.before]), [['Paso RECOVER · Controles obligatorios', 'Ninguno']]);
  assert.match(rows[0].after, /Comprobar la identidad del titular, antes de restituir el acceso\. Fuente: Guía sintética/);
  assert.equal(comparePlaybookContent(content([step({ controls: undefined })]), content([step({ controls: [] })])).length, 0);
  assert.equal(controlText(control()), 'Comprobar la identidad del titular, antes de restituir el acceso.'); assert.match(controlDetail(control()), /identidad$/);
});


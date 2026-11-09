import { isUuid } from './home.js';
import { checkedText } from './playbook-drafts.js';

export const fileLimit = 10 * 1024 * 1024;
export const fileTypes = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'];
export const evidencePath = item => `/api/organizations/${item.organizationId}/incidents/${item.id}/evidence`;
export const evidenceLabel = row => row.title ?? 'Evidencia retirada';
const revision = n => Number.isSafeInteger(n) && n > 0;

export function validateEvidence(row, item, id = row?.id) {
  if (!isUuid(id) || row?.id !== id || row.organizationId !== item.organizationId || row.incidentId !== item.id ||
      !(row.taskId === null && row.executionId === null || isUuid(row.taskId) && isUuid(row.executionId)) ||
      !['TEXT', 'REFERENCE', 'FILE'].includes(row.kind) || !['INTERNAL', 'CONFIDENTIAL', 'RESTRICTED'].includes(row.classification) ||
      !['ACTIVE', 'WITHDRAWN'].includes(row.status) || !revision(row.revision) || !Number.isFinite(Date.parse(row.createdAt)) ||
      (row.status === 'ACTIVE' ? typeof row.title !== 'string' : row.title !== null || row.content !== null) ||
      !(row.content === null || typeof row.content === 'string')) throw new Error('La evidencia no coincide con el incidente consultado.');
  return row;
}

export async function evidencePage(api, item, skip = 0) {
  const page = await api.request(evidencePath(item) + '?skip=' + skip + '&limit=50');
  if (!Array.isArray(page?.items) || page.items.length > 50 ||
      !(page.nextSkip === null || page.items.length === 50 && page.nextSkip === skip + 50 && page.nextSkip <= 1000000)) {
    throw new Error('Listado de evidencias inválido.');
  }
  for (const row of page.items) validateEvidence(row, item);
  if (new Set(page.items.map(row => row.id)).size !== page.items.length) throw new Error('Listado de evidencias inválido.');
  return page;
}

export const taskEvidence = (rows, runId, taskId) =>
  rows.filter(row => row.status === 'ACTIVE' && row.executionId === runId && row.taskId === taskId);

export function registration(item, task, fields) {
  const { kind, classification, file } = fields;
  if (!['Text', 'Reference', 'File'].includes(kind) || !['Internal', 'Confidential', 'Restricted'].includes(classification)) {
    throw new Error('Selecciona el tipo y la clasificación.');
  }
  const data = {
    classification, title: checkedText(fields.title, 'El título', 200),
    executionId: task?.executionId ?? null, taskId: task?.id ?? null,
    expectedIncidentRevision: item.revision, reason: checkedText(fields.reason, 'El motivo', 2000)
  };
  if (kind === 'File') {
    if (!file || !file.size || file.size > fileLimit || !fileTypes.includes(file.type)) {
      throw new Error('Selecciona un PDF, PNG, JPEG o TXT de hasta 10 MiB.');
    }
    const form = new FormData();
    form.set('metadata', JSON.stringify(data));
    form.set('file', file);
    return { path: evidencePath(item) + '/files', form, data };
  }
  const content = checkedText(fields.content, 'El contenido', kind === 'Reference' ? 2048 : 16000);
  if (kind === 'Reference') {
    const url = URL.parse(content);
    if (!/^https:\/\//i.test(content) || !url || url.username || url.password || /[\s\u0000-\u001f\u007f]/u.test(content)) {
      throw new Error('Ingresa una referencia HTTPS sin credenciales.');
    }
  }
  return { path: evidencePath(item), data: { ...data, kind, content } };
}

export function validateFile(file, row) {
  if (file?.evidenceId !== row.id || !revision(file.revision) || typeof file.state !== 'string') {
    throw new Error('El archivo no coincide con la evidencia consultada.');
  }
  return file;
}

export function reviewCommand(item, run, row, page, fields) {
  const task = run.tasks.find(task => task.id === row.taskId);
  if (row.executionId !== run.id || !task || row.status !== 'ACTIVE' || !page?.contextToken ||
      !['Evidence', 'Alternative'].includes(fields.kind) || !['accept', 'reject'].includes(fields.decision) ||
      !['self', 'independent'].includes(fields.relationship)) throw new Error('Completa los campos de la revisión.');
  if (fields.kind === 'Evidence' && (task.status !== 'COMPLETED' || task.completionEvidenceId !== row.id)) {
    throw new Error('Selecciona la evidencia que se usó para completar esta tarea.');
  }
  const selfReview = fields.relationship === 'self';
  return {
    kind: fields.kind, evidenceId: row.id, accepted: fields.decision === 'accept',
    method: checkedText(fields.method, 'El método', 2000), assessment: checkedText(fields.assessment, 'La evaluación', 4000),
    alternativeProcedure: fields.kind === 'Alternative' ? checkedText(fields.procedure, 'El procedimiento alternativo', 4000) : null,
    reason: checkedText(fields.reason, 'El motivo', 2000), selfReview,
    selfReviewJustification: selfReview ? checkedText(fields.justification, 'La justificación', 2000) : null,
    expectedIncidentRevision: item.revision, expectedContext: page.contextToken
  };
}

export function validateReviews(page, item, run, after) {
  if (typeof page?.contextToken !== 'string' || !page.contextToken || page.requiresHumanReview !== true ||
      page.authorizesExecution !== false || !Array.isArray(page.items) || page.items.length > 50) throw new Error('Historial de revisión inválido.');
  let last = after;
  for (const row of page.items) {
    if (!isUuid(row.id) || !isUuid(row.evidenceId) || !run.tasks.some(task => task.id === row.taskId) ||
        !revision(row.incidentRevision) || row.incidentRevision <= last || row.incidentRevision > item.revision ||
        !['EVIDENCE', 'ALTERNATIVE'].includes(row.kind) || typeof row.accepted !== 'boolean' ||
        typeof row.isCurrent !== 'boolean' || typeof row.assessment !== 'string') throw new Error('Revisión fuera del contexto consultado.');
    last = row.incidentRevision;
  }
  if (!(page.nextRevision === null || page.items.length === 50 && page.nextRevision === last)) throw new Error('Paginación de revisión inválida.');
  return page;
}

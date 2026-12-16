import { stepsWithoutControl } from './playbook-controls.js';
import { isUuid } from './home.js';
import { checkedText, draftContent, draftDetail, draftPath, sameDraftContent } from './playbook-drafts.js';

export const reviewActions = Object.freeze({
  SUBMITTED: 'Envío a revisión',
  PUBLISHED: 'Publicación',
  REJECTED: 'Rechazo',
  WITHDRAWN: 'Retiro'
});

function requireControls(base) {
  const missing = stepsWithoutControl(base.steps);
  if (missing.length) throw new Error(`Los pasos que requieren aprobación necesitan al menos un control obligatorio. Falta en: ${missing.join(', ')}. Agrégalo en el borrador.`);
}

export function reviewCommand(base, fields) {
  const revision = base.playbook.revision;
  if (!Number.isSafeInteger(revision) || revision < 1 || revision >= Number.MAX_SAFE_INTEGER ||
      !isUuid(base.playbook.id) || !isUuid(base.versionId)) throw new Error('La versión requiere una nueva consulta.');
  const path = `${draftPath(base.playbook.organizationId)}/${base.playbook.id}/versions/${base.versionId}/review-requests`;
  const body = { reason: checkedText(fields.reason, 'El motivo', 2000), expectedRevision: revision };
  if (base.status === 'DRAFT' && base.reviewRequestId === null) {
    if (!base.steps.length) throw new Error('Agrega al menos un paso al borrador antes de solicitar revisión.');
    requireControls(base);
    return { path, method: 'POST', body, status: 'IN_REVIEW' };
  }
  if (base.status !== 'IN_REVIEW' || !isUuid(base.reviewRequestId)) throw new Error('La versión ya no tiene una revisión pendiente.');
  if (!['publish', 'reject'].includes(fields.decision)) throw new Error('Elige si quieres publicar o devolver a borrador.');
  body.publish = fields.decision === 'publish';
  if (body.publish) requireControls(base);
  if (body.publish && !['self', 'other'].includes(fields.relationship)) {
    throw new Error('Indica quién solicitó la revisión antes de publicar.');
  }
  body.selfApproval = body.publish && fields.relationship === 'self';
  body.selfApprovalJustification = body.selfApproval
    ? checkedText(fields.justification, 'La justificación de autoaprobación', 2000)
    : null;
  return { path: `${path}/${base.reviewRequestId}`, method: 'PUT', body, status: body.publish ? 'PUBLISHED' : 'DRAFT' };
}

export function confirmReview(item, base, command) {
  draftDetail(item, base.playbook.organizationId, base.playbook.id);
  const published = command.status === 'PUBLISHED';
  const expectedPointer = published ? base.versionId : base.playbook.currentPublishedVersionId;
  const requestMatches = {
    IN_REVIEW: isUuid(item.reviewRequestId) && item.reviewRequestId !== base.reviewRequestId,
    PUBLISHED: item.reviewRequestId === base.reviewRequestId && Number.isFinite(Date.parse(item.publishedAt)),
    DRAFT: item.reviewRequestId === null
  }[command.status];
  if (item.status !== command.status || item.versionId !== base.versionId ||
      item.versionNumber !== base.versionNumber || item.playbook.revision !== base.playbook.revision + 1 ||
      item.playbook.currentPublishedVersionId !== expectedPointer || !requestMatches ||
      !sameDraftContent(draftContent(item), draftContent(base))) {
    throw new Error('La respuesta no confirma la acción de revisión.');
  }
  return item;
}

export function validateReviewHistory(items, afterRevision, snapshotRevision) {
  if (!Array.isArray(items) || items.length > 50) throw new Error('Historial inválido.');
  let previous = afterRevision;
  const ids = new Set();
  for (const item of items) {
    if (!isUuid(item?.id) || ids.has(item.id.toLowerCase()) || !isUuid(item.versionId) ||
        !isUuid(item.actorUserId) || !Object.hasOwn(reviewActions, item.action) ||
        (item.action === 'WITHDRAWN' ? item.requestId !== null : !isUuid(item.requestId)) ||
        !Number.isSafeInteger(item.revision) || item.revision <= previous || item.revision > snapshotRevision ||
        typeof item.reason !== 'string' || !Number.isFinite(Date.parse(item.occurredAt)) ||
        typeof item.selfApproval !== 'boolean' ||
        (item.selfApproval
          ? item.action !== 'PUBLISHED' || typeof item.selfApprovalJustification !== 'string' || !item.selfApprovalJustification.trim()
          : item.selfApprovalJustification !== null)) throw new Error('Historial inválido o de una revisión posterior.');
    previous = item.revision;
    ids.add(item.id.toLowerCase());
  }
  return items;
}

import { isUuid } from './home.js';
import { checkedText, draftContent, draftDetail, draftPath, sameDraftContent } from './playbook-drafts.js';
import { validateCurrent } from './playbooks.js';

export function cloneCommand(source, organization, reason) {
  const scope = source.playbook.visibility === 'PUBLIC' ? 'public' : 'private';
  validateCurrent(source, organization, scope, source.playbook.id);
  return {
    path: draftPath(organization) + '/clones',
    body: {
      sourcePlaybookId: source.playbook.id,
      sourceVersionId: source.versionId,
      expectedSourceRevision: source.playbook.revision,
      reason: checkedText(reason, 'El motivo', 2000)
    }
  };
}

export function confirmClone(item, organization, source) {
  draftDetail(item, organization);
  const clone = item.playbook;
  if (clone.id === source.playbook.id || item.versionId === source.versionId ||
      clone.sourceVersionId !== source.versionId || clone.sourceRevision !== source.playbook.revision ||
      clone.revision !== 1 || clone.currentPublishedVersionId !== null || item.status !== 'DRAFT' ||
      item.versionNumber !== 1 || item.reviewRequestId !== null || item.publishedAt !== null ||
      !sameDraftContent(draftContent(item), draftContent(source))) {
    throw new Error('La respuesta no confirma el borrador privado esperado.');
  }
  return item;
}

export function validateOrigin(origin, playbook) {
  if (origin?.playbookId !== playbook.id || !isUuid(origin.sourcePlaybookId) ||
      origin.sourcePlaybookId === playbook.id || !isUuid(origin.sourceVersionId) ||
      origin.sourceVersionId !== playbook.sourceVersionId || origin.sourceRevision !== playbook.sourceRevision ||
      !Number.isSafeInteger(origin.sourceRevision) || origin.sourceRevision < 1 ||
      typeof origin.reason !== 'string' || !origin.reason.trim() ||
      !isUuid(origin.createdByUserId) || !Number.isFinite(Date.parse(origin.createdAt))) {
    throw new Error('Procedencia inválida.');
  }
  return origin;
}

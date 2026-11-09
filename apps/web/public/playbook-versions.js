import { isUuid } from './home.js';
import { checkedText, draftContent, draftDetail, draftPath, sameDraftContent } from './playbook-drafts.js';

export function versionActions(snapshot, latest) {
  const actions = [];
  if (['PUBLISHED', 'ARCHIVED'].includes(snapshot.status) && Number.isFinite(Date.parse(snapshot.publishedAt)) &&
      ['PUBLISHED', 'ARCHIVED'].includes(latest.status) && latest.versionNumber < 2147483647) actions.push('create');
  if (snapshot.status === 'PUBLISHED') actions.push('withdraw');
  return actions;
}

export function validateVersionPage(items, cursor, maximum) {
  if (!Array.isArray(items) || items.length > 50) throw new Error('Listado de versiones inválido.');
  let last = cursor;
  const ids = new Set();
  for (const item of items) {
    if (!isUuid(item?.id) || ids.has(item.id) || !Number.isInteger(item.versionNumber) ||
        item.versionNumber <= last || item.versionNumber > maximum || typeof item.title !== 'string' ||
        !['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'].includes(item.status)) {
      throw new Error('Listado de versiones inválido o desactualizado.');
    }
    ids.add(item.id);
    last = item.versionNumber;
  }
  return items;
}

export function versionCommand(snapshot, latest, action, reason) {
  if (!versionActions(snapshot, latest).includes(action)) throw new Error('Elige una acción disponible para esta versión.');
  const { id, organizationId, revision } = snapshot.playbook;
  if (!isUuid(id) || !isUuid(snapshot.versionId) || !Number.isSafeInteger(revision) ||
      revision < 1 || revision >= Number.MAX_SAFE_INTEGER) throw new Error('Vuelve a consultar la versión.');
  const root = `${draftPath(organizationId)}/${id}/versions`;
  const body = { reason: checkedText(reason, 'El motivo', 2000), expectedRevision: revision };
  if (action === 'create') {
    body.sourceVersionId = snapshot.versionId;
    return { path: root, method: 'POST', body, action, versionNumber: latest.versionNumber + 1 };
  }
  return { path: `${root}/${snapshot.versionId}/withdrawals`, method: 'POST', body, action };
}

export function confirmVersionAction(item, snapshot, command) {
  const base = snapshot.playbook;
  draftDetail(item, base.organizationId, base.id);
  const create = command.action === 'create';
  const expectedPointer = !create && base.currentPublishedVersionId === snapshot.versionId
    ? null : base.currentPublishedVersionId;
  const versionMatches = create
    ? item.versionId !== snapshot.versionId && item.sourceVersionId === snapshot.versionId &&
      item.versionNumber === command.versionNumber && item.reviewRequestId === null && item.publishedAt === null
    : item.versionId === snapshot.versionId && item.versionNumber === snapshot.versionNumber &&
      item.publishedAt === snapshot.publishedAt;
  if (item.status !== (create ? 'DRAFT' : 'ARCHIVED') || !versionMatches ||
      item.playbook.revision !== base.revision + 1 || item.playbook.currentPublishedVersionId !== expectedPointer ||
      !sameDraftContent(draftContent(item), draftContent(snapshot))) {
    throw new Error('La respuesta no confirma la acción sobre la versión.');
  }
  return item;
}

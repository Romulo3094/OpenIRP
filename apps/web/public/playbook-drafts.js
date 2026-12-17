import { isUuid } from './home.js';
import { checkStepControls } from './playbook-controls.js';
import { validatePlaybookSummary, validateVersionGraph } from './playbooks.js';

export const limits = Object.freeze({ steps: 100, dependencies: 500, requirements: 300 });
export const levels = ['Required', 'Recommended'];

export function draftPath(organization) {
  if (organization === 'platform' || organization === null) return '/api/platform/playbooks';
  if (!isUuid(organization)) throw new Error('Organización inválida.');
  return `/api/organizations/${organization}/playbooks`;
}

export function draftPage(page, organization, skip) {
  if (!Array.isArray(page?.items) || page.items.length > 50 ||
      !(page.nextSkip === null || (page.items.length === 50 && page.nextSkip === skip + 50 && page.nextSkip <= 1000000))) {
    throw new Error('Respuesta de listado inválida.');
  }
  for (const item of page.items) validatePlaybookSummary(item, organization === 'platform' ? null : organization, organization === 'platform' || organization === null ? 'public' : 'private', false);
  if (new Set(page.items.map(item => item.id.toLowerCase())).size !== page.items.length) {
    throw new Error('El listado contiene identificadores repetidos.');
  }
  return page;
}

export function draftDetail(item, organization, id) {
  validatePlaybookSummary(item?.playbook, organization === 'platform' ? null : organization, organization === 'platform' || organization === null ? 'public' : 'private', false);
  if ((id && item.playbook.id.toLowerCase() !== id.toLowerCase()) || !isUuid(item.versionId) ||
      !Number.isSafeInteger(item.versionNumber) || item.versionNumber < 1 ||
      !['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'].includes(item.status) ||
      typeof item.objective !== 'string' || typeof item.instructions !== 'string') {
    throw new Error('Respuesta de versión inválida.');
  }
  validateVersionGraph(item);
  return item;
}

export function draftContent(item) {
  const codes = new Map(item.steps.map(step => [step.id.toLowerCase(), step.code]));
  return {
    title: item.playbook.title, categoryId: item.playbook.categoryId,
    objective: item.objective, instructions: item.instructions,
    steps: item.steps.map(({ code, position, phase, instructions, isRequired, requiresApproval, requiresEvidence, controls }) =>
      ({ code, position, phase, instructions, isRequired, requiresApproval, requiresEvidence, controls: (controls ?? []).map(({ text, beforeAction, source, terms }) => ({ text, beforeAction, source, terms })) })),
    dependencies: item.dependencies.map(edge => ({
      predecessorCode: codes.get(edge.predecessorId.toLowerCase()),
      successorCode: codes.get(edge.successorId.toLowerCase())
    })),
    requirements: item.requirements.map(requirement => ({
      capabilityId: requirement.capabilityId,
      stepCode: requirement.stepId === null ? null : codes.get(requirement.stepId.toLowerCase()),
      level: requirement.level
    }))
  };
}

export function checkedText(value, label, max) {
  if (!value.trim() || value.length > max || value.includes('\0')) {
    throw new Error(`${label} requiere entre 1 y ${max} caracteres de texto.`);
  }
  return value.trim();
}

export function validateDraftContent(content) {
  content.title = checkedText(content.title, 'El título', 200);
  content.objective = checkedText(content.objective, 'El objetivo', 4000);
  content.instructions = checkedText(content.instructions, 'Las instrucciones generales', 12000);
  if (!isUuid(content.categoryId)) throw new Error('Selecciona una categoría.');
  for (const [key, max] of Object.entries(limits)) {
    if (content[key].length > max) throw new Error('Se superó el límite de filas.');
  }

  const outgoing = new Map();
  const positions = new Set();
  for (const [rowIndex, step] of content.steps.entries()) {
    let field = /^[A-Z][A-Z0-9_]{0,59}$/.test(step.code) ? 'position' : 'code';
    try {
    if (!/^[A-Z][A-Z0-9_]{0,59}$/.test(step.code) || !Number.isInteger(step.position) ||
        step.position < 1 || step.position > 10000) {
      throw new Error('Cada paso necesita un código en mayúsculas y una posición entre 1 y 10000.');
    }
    if (outgoing.has(step.code) || positions.has(step.position)) {
      field = outgoing.has(step.code) ? 'code' : 'position';
      throw new Error('Los códigos y las posiciones de los pasos deben ser únicos.');
    }
    field = 'phase';
    step.phase = checkedText(step.phase, `La fase de ${step.code}`, 60);
    field = 'instructions';
    step.instructions = checkedText(step.instructions, `Las instrucciones de ${step.code}`, 8000);
    field = 'controls';
    step.controls = checkStepControls(step.controls ?? [], step.code);
    outgoing.set(step.code, new Set());
    positions.add(step.position);
    } catch(error) { throw Object.assign(error, { section:'steps', rowIndex, field: error.field ?? field }); }
  }

  const incoming = new Map([...outgoing.keys()].map(code => [code, 0]));
  for (const [rowIndex, { predecessorCode, successorCode }] of content.dependencies.entries()) {
    try {
    if (!outgoing.has(predecessorCode) || !incoming.has(successorCode)) {
      throw new Error('Cada dependencia debe usar dos códigos de pasos existentes.');
    }
    const successors = outgoing.get(predecessorCode);
    if (successors.has(successorCode)) throw new Error('Hay una dependencia repetida.');
    successors.add(successorCode);
    incoming.set(successorCode, incoming.get(successorCode) + 1);
    }catch(error){throw Object.assign(error,{section:'dependencies',rowIndex,field:outgoing.has(predecessorCode)?'successorCode':'predecessorCode'});}
  }
  const ready = [...incoming.keys()].filter(code => incoming.get(code) === 0);
  for (const code of ready) {
    for (const successor of outgoing.get(code)) {
      const remaining = incoming.get(successor) - 1;
      incoming.set(successor, remaining);
      if (remaining === 0) ready.push(successor);
    }
  }
  if (ready.length !== outgoing.size) throw new Error('Las dependencias forman un ciclo.');

  const requirements = new Set();
  for (const [rowIndex, { capabilityId, stepCode, level }] of content.requirements.entries()) {
    try {
    if (!isUuid(capabilityId) || !levels.includes(level) || (stepCode !== null && !outgoing.has(stepCode))) {
      throw new Error('Selecciona una capacidad y un nivel. Si aplica a un paso, indica su código.');
    }
    const key = `${capabilityId.toLowerCase()}:${stepCode ?? ''}`;
    if (requirements.has(key)) throw new Error('La misma capacidad está repetida para un paso o para el playbook.');
    requirements.add(key);
    }catch(error){throw Object.assign(error,{section:'requirements',rowIndex,field:!isUuid(capabilityId)?'capabilityId':!levels.includes(level)?'level':'stepCode'});}
  }
  return content;
}

function comparable(content) {
  const sorted = rows => rows.map(row => JSON.stringify(row)).sort();
  return JSON.stringify({
    ...content,
    categoryId: content.categoryId.toLowerCase(),
    steps: sorted(content.steps.map(step => ({ ...step, controls: step.controls ?? [] }))),
    dependencies: sorted(content.dependencies),
    requirements: sorted(content.requirements.map(row => ({ ...row, capabilityId: row.capabilityId.toLowerCase() })))
  });
}

export function sameDraftContent(left, right) {
  return comparable(left) === comparable(right);
}

export function confirmDraftSave(item, organization, base, content) {
  draftDetail(item, organization, base?.playbook.id);
  const expected = base ? base.playbook.revision + 1 : 1;
  if (item.status !== 'DRAFT' || item.playbook.revision !== expected ||
      (base && (item.versionId !== base.versionId || item.versionNumber !== base.versionNumber)) ||
      (!base && (item.versionNumber !== 1 || item.playbook.currentPublishedVersionId !== null)) ||
      !sameDraftContent(draftContent(item), content)) {
    throw new Error('La respuesta no confirma el borrador solicitado.');
  }
  return item;
}

import { isUuid } from './home.js';
import { checkedText } from './playbook-drafts.js';

export const operations = {
  explain: { label: 'Explicar paso', kind: 'EXPLAIN_STEP', context: '/assistance-context', generate: '/assistance', history: '/assistance-assessments', task: true },
  adapt: { label: 'Adaptar paso', kind: 'ADAPT_STEP', context: '/adaptation-context', generate: '/adaptation', history: '/assistance-assessments', task: true },
  summary: { label: 'Resumir incidente', kind: 'SUMMARIZE_INCIDENT', context: '/summary-context', generate: '/summaries', history: '/summaries' },
  proposal: { label: 'Proponer playbook', kind: 'PROPOSE_PLAYBOOK', context: '/playbook-proposal-context', generate: '/playbook-proposals', history: '/playbook-proposals' }
};
const positive = n => Number.isSafeInteger(n) && n > 0;
const token = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
const list = value => Array.isArray(value) && value.length <= 100 && value.every(row => typeof row === 'string');
const invalid = () => { throw new Error('La respuesta no coincide con el contexto consultado.'); };

export function assistanceRoot(item, runId, taskId) {
  if (!isUuid(item?.organizationId) || !isUuid(item.id) || (runId !== null && (!isUuid(runId) || !isUuid(taskId)))) invalid();
  const incident = '/api/organizations/' + item.organizationId + '/incidents/' + item.id;
  return runId === null ? incident : incident + '/executions/' + runId + '/tasks/' + taskId;
}

export function validateAiContext(value, item, scope, source) {
  const op = operations[scope.mode];
  if (value?.kind !== op.kind || !token(value.contextToken) || value.incidentRevision !== item.revision ||
      !value.input || typeof value.input.schemaVersion !== 'string' ||
      (op.task ? value.taskId !== scope.taskId || !positive(value.executionRevision) : value.incidentId !== item.id)) invalid();
  if (scope.mode === 'proposal' && (!source || value.playbookId !== source.id ||
      value.versionId !== source.currentPublishedVersionId || value.playbookRevision !== source.revision ||
      value.authorizesPublication !== false || value.authorizesExecution !== false)) invalid();
  return value;
}

export function validateAssessment(value, item, scope, expectedId = value?.id) {
  const op = operations[scope.mode];
  if (!isUuid(expectedId) || value?.id !== expectedId || !positive(value.incidentRevision) ||
      !['VALID', 'INVALID', 'UNAVAILABLE', 'STALE'].includes(value.outcome) ||
      typeof value.isCurrent !== 'boolean' || typeof value.model !== 'string' ||
      !Number.isSafeInteger(value.durationMs) || value.durationMs < 0 ||
      !Number.isFinite(Date.parse(value.occurredAt)) || !token(value.contextToken) ||
      value.authorizesExecution !== false || value.manualOperationAvailable !== true ||
      (op.task ? value.taskId !== scope.taskId || !positive(value.executionRevision) ||
        !['EXPLAIN_STEP', 'ADAPT_STEP'].includes(value.kind) : value.incidentId !== item.id || value.kind !== op.kind)) invalid();
  if (scope.mode === 'proposal' && (!isUuid(value.sourcePlaybookId) || !isUuid(value.sourceVersionId) ||
      !positive(value.sourceRevision) || value.authorizesPublication !== false)) invalid();
  if (scope.mode === 'summary' && value.authorizesClosure !== false) invalid();
  if (value.outcome === 'VALID') {
    const result = value.recommendation ?? value.summary ?? value.notes;
    if (!result || !list(result.cautions)) invalid();
    if (op.task && (typeof result.guidance !== 'string' || typeof result.stepCode !== 'string' || !list(result.assumptions))) invalid();
    if (scope.mode === 'summary' && (typeof result.overview !== 'string' || !list(result.unknowns))) invalid();
    if (scope.mode === 'proposal' && (!Array.isArray(result.steps) || result.steps.length > 100 || !list(result.assumptions) ||
        result.steps.some(step => typeof step?.stepCode !== 'string' || typeof step.guidance !== 'string'))) invalid();
  }
  const decision = value.review ?? value.decision;
  if (decision && (!isUuid(decision.id) || decision.assessmentId !== value.id || decision.authorizesExecution !== false)) invalid();
  return value;
}

export function validateAiPage(page, item, scope, skip) {
  if (!Array.isArray(page?.items) || page.items.length > 50 ||
      !(page.nextSkip === null || page.items.length === 50 && page.nextSkip === skip + 50 && page.nextSkip <= 1000000)) invalid();
  for (const row of page.items) validateAssessment(row, item, scope);
  if (new Set(page.items.map(row => row.id)).size !== page.items.length) invalid();
  return page;
}

export function generationBody(item, scope, reason) {
  const ctx = validateAiContext(scope.context, item, scope, scope.source);
  return {
    expectedIncidentRevision: ctx.incidentRevision, expectedContext: ctx.contextToken, reason: checkedText(reason, 'El motivo', 2000),
    ...(operations[scope.mode].task && { expectedExecutionRevision: ctx.executionRevision }),
    ...(scope.mode === 'proposal' && { playbookId: ctx.playbookId, versionId: ctx.versionId, expectedPlaybookRevision: ctx.playbookRevision })
  };
}

export function decisionBody(scope, row, action, reason) {
  const why = checkedText(reason, 'El motivo', 2000);
  if (row.outcome !== 'VALID' || row.review || row.decision) invalid();
  if (scope.mode === 'proposal') {
    const c = row.decisionContext;
    if (!positive(c?.incidentRevision) || !token(c.riskContextToken) ||
        !(action === 'convert' && c.canConvert === true && row.isCurrent || action === 'reject' && c.canReject === true)) invalid();
    return { expectedIncidentRevision: c.incidentRevision, expectedRiskContext: c.riskContextToken, reason: why,
      ...(action === 'convert' && { expectedPlaybookRevision: row.sourceRevision, expectedProposalContext: row.contextToken }) };
  }
  const c = row.reviewContext;
  if (!positive(c?.incidentRevision) || !token(c.contextToken) ||
      !(action === 'accept' && c.canAccept === true && row.isCurrent || action === 'reject' && c.canReject === true)) invalid();
  if (operations[scope.mode].task && !positive(c.executionRevision)) invalid();
  return { expectedIncidentRevision: c.incidentRevision, expectedContext: c.contextToken,
    decision: action === 'accept' ? 'Accepted' : 'Rejected', reason: why,
    ...(operations[scope.mode].task && { expectedExecutionRevision: c.executionRevision }) };
}

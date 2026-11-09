import { isUuid } from './home.js';
import { checkedText } from './playbook-drafts.js';
import { executionPath, validateExecution } from './incident-executions.js';

export const controlLabels = {
  approval: 'Aprobación de tarea', skip: 'Omisión de tarea', dependency: 'Excepción de dependencia',
  security: 'Avisos de seguridad', finish: 'Finalizar ejecución', history: 'Historial de ejecución'
};
const preStart = task => ['PENDING', 'BLOCKED'].includes(task?.status) && isUuid(task.assignedMembershipId);
const text = value => typeof value === 'string';
const date = value => text(value) && Number.isFinite(Date.parse(value));
const actions = ['REQUESTED', 'APPROVED', 'REJECTED'];

function controlPath(run, control) {
  const root = executionPath(run.organizationId, run.incidentId) + '/' + run.id;
  const task = run.tasks.find(item => item.id === control.taskId);
  if (control.kind === 'finish') return root;
  if (control.kind === 'history') return root + '/events';
  if (control.kind === 'security') return root + '/security-hold';
  if (!task) throw new Error('Tarea inválida.');
  const taskPath = root + '/tasks/' + task.id;
  if (control.kind === 'approval') return taskPath + '/approvals';
  if (control.kind === 'skip') return taskPath + '/skip-authorizations';
  if (control.kind === 'dependency' && run.dependencies.some(edge =>
    edge.successorTaskId === task.id && edge.predecessorTaskId === control.predecessor)) {
    return taskPath + '/dependencies/' + control.predecessor + '/exceptions';
  }
  throw new Error('Control de ejecución inválido.');
}

export function validateControlHistory(rows, run, control, after) {
  if (!Array.isArray(rows) || rows.length > 50) throw new Error('Historial inválido.');
  let last = after;
  for (const row of rows) {
    const revision = control.kind === 'history' ? row?.revision : row?.executionRevision;
    if (!isUuid(row?.id) || !Number.isSafeInteger(revision) || revision <= last || revision > run.revision ||
        !text(row.reason) || !date(row.occurredAt) || !isUuid(row.actorUserId)) throw new Error('Evento inválido o posterior a la consulta.');
    if (control.kind !== 'history' && (!actions.includes(row.action) || !isUuid(row.assignedMembershipId) ||
        (row.action === 'REQUESTED' ? row.requestId !== null : !isUuid(row.requestId)) ||
        typeof row.selfApproval !== 'boolean' || (row.selfApproval ? !text(row.selfApprovalJustification) : row.selfApprovalJustification !== null) ||
        (control.kind !== 'approval' && (!text(row.impact) || !text(row.residualRisk) ||
          !Number.isSafeInteger(row.incidentRevision) || row.incidentRevision < 1 || row.incidentRevision > run.incidentRevision)) ||
        (control.kind === 'dependency' && row.predecessorTaskId !== control.predecessor))) throw new Error('Decisión inválida.');
    if (control.kind === 'history' && (!text(row.action) || !Number.isSafeInteger(row.incidentRevision) ||
        row.incidentRevision < 1 || row.incidentRevision > run.incidentRevision ||
        (row.taskId !== null && !run.tasks.some(task => task.id === row.taskId)))) throw new Error('Evento fuera de la ejecución.');
    last = revision;
  }
  return rows;
}

function validateSecurity(value, run) {
  if (value?.executionId !== run.id || value.versionId !== run.versionId || value.executionRevision !== run.revision ||
      value.incidentRevision !== run.incidentRevision || value.executionStatus !== run.status || value.versionStatus !== run.versionStatus ||
      typeof value.continuityAuthorized !== 'boolean' || !Array.isArray(value.decisions) ||
      (value.currentHold !== null && (!isUuid(value.currentHold?.id) || value.currentHold.versionId !== run.versionId ||
        !text(value.currentHold.reason) || !date(value.currentHold.occurredAt))) ||
      value.decisions.some(row => !isUuid(row?.id) || row.securityHoldId !== value.currentHold?.id ||
        !['CONTINUE', 'CANCEL'].includes(row.action) || !text(row.reason) || !date(row.occurredAt) ||
        !Number.isSafeInteger(row.executionRevision) || row.executionRevision < 1 || row.executionRevision > run.revision)) {
    throw new Error('El aviso cambió durante la consulta.');
  }
  return value;
}

export function executionControlOptions(incident, run, control) {
  if (incident.status !== 'IN_RESPONSE' || run.status !== 'IN_PROGRESS' || !control.complete || control.denied) return [];
  if (control.kind === 'finish') {
    if (control.security?.currentHold && !control.security.continuityAuthorized) return [];
    const complete = run.tasks.every(task => ['COMPLETED', 'SKIPPED'].includes(task.status));
    return [...(complete && (run.versionStatus === 'PUBLISHED' || control.security?.continuityAuthorized) ? ['complete'] : []),
      ...(!control.security?.currentHold ? ['cancel'] : [])];
  }
  if (control.kind === 'security') {
    if (!control.security?.currentHold) return [];
    return [...(!control.security.continuityAuthorized ? ['continue'] : []), 'securityCancel'];
  }
  const task = run.tasks.find(row => row.id === control.taskId);
  if (!task || control.kind === 'history') return [];
  const allowed = [];
  if (control.kind === 'dependency' && ['PENDING', 'BLOCKED', 'IN_PROGRESS'].includes(task.status) && control.revocable) {
    allowed.push('revoke');
  }
  if (!preStart(task) || (control.kind === 'approval' && !task.requiresApproval) ||
      (control.kind === 'dependency' && run.tasks.find(row => row.id === control.predecessor)?.status !== 'SKIPPED')) return allowed;
  const request = control.rows.findLast(row => row.action === 'REQUESTED');
  const decision = request && control.rows.find(row => row.requestId === request.id);
  const current = request?.assignedMembershipId === task.assignedMembershipId &&
    (control.kind === 'approval'
      ? !control.reassigned
      : request.executionRevision === run.revision && request.incidentRevision === run.incidentRevision);
  if (current && !decision) allowed.push('approve', 'reject');
  else if (!(control.kind === 'approval' && current && decision?.action === 'APPROVED') &&
      !(control.kind === 'dependency' && control.effective)) allowed.push('request');
  return allowed;
}

export function executionControlCommand(incident, run, control, fields) {
  const action = fields.action;
  if (!executionControlOptions(incident, run, control).includes(action) || run.incidentId !== incident.id ||
      run.organizationId !== incident.organizationId || run.incidentRevision !== incident.revision ||
      ![incident.revision, run.revision].every(n => Number.isSafeInteger(n) && n > 0 && n < Number.MAX_SAFE_INTEGER)) {
    throw new Error('Elige una acción disponible en la consulta actual.');
  }
  let path = controlPath(run, control);
  const body = { expectedIncidentRevision: incident.revision, expectedExecutionRevision: run.revision,
    reason: checkedText(fields.reason, 'El motivo', 2000) };
  let status = 'IN_PROGRESS';
  let taskStatus = null;
  if (action === 'approve' || action === 'reject') {
    const request = control.rows.findLast(row => row.action === 'REQUESTED');
    path += '/' + request.id + '/decision';
    body.approve = action === 'approve';
    if (body.approve && !['self', 'other'].includes(fields.relationship)) throw new Error('Indica quién solicitó la autorización.');
    body.selfApproval = body.approve && fields.relationship === 'self';
    body.selfApprovalJustification = body.selfApproval
      ? checkedText(fields.justification, 'La justificación de autoaprobación', 2000) : null;
    if (body.approve && control.kind === 'skip') taskStatus = 'SKIPPED';
  } else if (action === 'request' && control.kind !== 'approval') {
    body.impact = checkedText(fields.impact, 'El impacto', 2000);
    body.residualRisk = checkedText(fields.risk, 'El riesgo residual', 2000);
  } else if (action === 'revoke') {
    path += '/' + control.revocable + '/revocation';
    const task = run.tasks.find(row => row.id === control.taskId);
    if (task.status === 'IN_PROGRESS') taskStatus = 'BLOCKED';
  } else if (action === 'complete' || action === 'cancel') {
    path += action === 'complete' ? '/completion' : '/cancellation';
    status = action === 'complete' ? 'COMPLETED' : 'CANCELLED';
  } else if (action === 'continue' || action === 'securityCancel') {
    path = path.replace(/\/security-hold$/, '/security-holds/') + control.security.currentHold.id + '/decision';
    body.continue = action === 'continue';
    if (!body.continue) status = 'CANCELLED';
  }
  return { path, body, action, status, taskStatus };
}

export function confirmExecutionControl(result, base, control, command) {
  validateExecution(result, base.organizationId, base.incidentId, base.id);
  if (result.revision !== base.revision + 1 || result.incidentRevision !== base.incidentRevision + 1 ||
      result.versionId !== base.versionId || result.playbookId !== base.playbookId || result.status !== command.status ||
      (result.status !== 'IN_PROGRESS' && (!date(result.finishedAt) || result.finishReason !== command.body.reason)) ||
      result.tasks.length !== base.tasks.length || base.tasks.some(before => {
        const after = result.tasks.find(row => row.id === before.id);
        const expected = before.id === control.taskId && command.taskStatus ? command.taskStatus : before.status;
        return !after || after.stepId !== before.stepId || after.assignedMembershipId !== before.assignedMembershipId ||
          after.status !== expected || after.completionEvidenceId !== before.completionEvidenceId;
      })) throw new Error('La respuesta no confirma la acción solicitada.');
  return result;
}

async function historyPage(api, run, control, after) {
  const path = controlPath(run, control) + '?afterRevision=' + after + '&limit=50';
  return validateControlHistory(await api.request(path), run, control, after);
}

function nextPage(rows, run, control) {
  const last = rows.at(-1);
  const revision = control.kind === 'history' ? last?.revision : last?.executionRevision;
  return rows.length === 50 && revision < run.revision ? revision : null;
}

async function reconcileControl(api, run, control) {
  if (!control.complete || !control.taskId) return control;
  const request = control.rows.findLast(row => row.action === 'REQUESTED');
  if (control.kind === 'approval' && request) {
    // An assignment, including reassignment to the same person, invalidates the earlier request.
    const task = run.tasks.find(row => row.id === control.taskId);
    if (task.changedAtRevision > request.executionRevision) {
      let after = request.executionRevision;
      const history = { kind: 'history' };
      while (after !== null) {
        const rows = await historyPage(api, run, history, after);
        if (rows.some(row => row.taskId === task.id && row.action === 'EXECUTION_TASK_ASSIGNED')) {
          return { ...control, reassigned: true };
        }
        after = nextPage(rows, run, history);
      }
    }
  } else if (control.kind === 'dependency') {
    const root = executionPath(run.organizationId, run.incidentId) + '/' + run.id;
    const readiness = await api.request(root + '/tasks/' + control.taskId + '/dependency-readiness');
    const edge = Array.isArray(readiness?.dependencies) && readiness.dependencies.find(row => row.predecessorTaskId === control.predecessor);
    if (readiness?.executionId !== run.id || readiness.versionId !== run.versionId || readiness.taskId !== control.taskId ||
        readiness.executionRevision !== run.revision || readiness.incidentRevision !== run.incidentRevision ||
        !edge || !['Unsatisfied', 'PredecessorCompleted', 'ApprovedException'].includes(edge.satisfaction)) {
      throw new Error('Cambió el contexto de la dependencia.');
    }
    const approval = control.rows.find(row => row.id === edge.latestDecisionId && row.action === 'APPROVED');
    return { ...control, satisfaction: edge.satisfaction, effective: edge.satisfaction === 'ApprovedException',
      revocable: approval && edge.revocationId === null ? approval.id : null,
      revocation: edge.revocationId ? edge.revocationReason : null };
  }
  return control;
}

export const executionControlMethods = {
  async openExecutionControl(kind, taskId = null, predecessor = null) {
    const s = this.state;
    if (!Object.hasOwn(controlLabels, kind) || s.phase !== 'executions' || s.executionMode || s.executionLoading ||
        !s.executionRun || s.conflict || s.uncertain) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '' });
    try {
      const runPath = executionPath(s.organization, s.item.id) + '/' + s.executionRun.id;
      const [incident, result] = await Promise.all([this.api.incident(s.organization, s.item.id), this.api.request(runPath)]);
      if (!this.current(generation)) return;
      const run = validateExecution(result, s.organization, s.item.id, s.executionRun.id);
      if (run.revision !== s.executionRun.revision || run.incidentRevision !== incident.revision) {
        this.emit({ executionIssue: 'La ejecución cambió. Actualiza antes de continuar.' });
        return;
      }
      let control = { kind, taskId, predecessor, rows: [], next: null, complete: true };
      if (kind === 'security' || kind === 'finish') {
        const security = validateSecurity(await this.api.request(runPath + '/security-hold'), run);
        control.security = security;
      } else {
        control.rows = await historyPage(this.api, run, control, 0);
        control.next = nextPage(control.rows, run, control);
        control.complete = control.next === null;
        control = await reconcileControl(this.api, run, control);
      }
      if (this.current(generation)) this.emit({ item: incident, executionRun: run, executionMode: 'control', executionControl: control });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudo consultar el control. Actualiza las ejecuciones.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async moreExecutionControlHistory() {
    const s = this.state;
    const control = s.executionControl;
    if (s.phase !== 'executions' || s.executionMode !== 'control' || s.executionLoading || control.next === null || s.conflict || s.uncertain) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '' });
    try {
      const page = await historyPage(this.api, s.executionRun, control, control.next);
      const next = nextPage(page, s.executionRun, control);
      const updated = await reconcileControl(this.api, s.executionRun, {
        ...control, rows: [...control.rows, ...page], next, complete: next === null
      });
      if (this.current(generation)) this.emit({ executionControl: updated });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudo continuar la consulta. Actualiza las ejecuciones.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async saveExecutionControl(fields) {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode !== 'control' || s.executionLoading || s.conflict || s.uncertain) return;
    let command;
    try {
      command = executionControlCommand(s.item, s.executionRun, s.executionControl, fields);
    } catch (error) {
      this.emit({ executionIssue: error.message });
      return;
    }
    const generation = this.generation;
    this.emit({ phase: 'saving-executions', executionIssue: '' });
    try {
      const response = await this.api.jsonCommand(command.path, 'POST', command.body, () => this.current(generation));
      if (!this.current(generation)) return;
      const run = confirmExecutionControl(response, s.executionRun, s.executionControl, command);
      const item = { ...s.item, revision: run.incidentRevision };
      const page = { ...s.executionPage, items: s.executionPage.items.map(row =>
        row.id === run.id ? { ...row, status: run.status, revision: run.revision } : row) };
      this.emit({ phase: 'executions', item, executionRun: run, executionPage: page, executionMode: null,
        executionControl: null, executionIssue: 'Acción de ejecución registrada.' });
      this.saved(item);
    } catch (error) {
      if (!this.current(generation)) return;
      if (error.status === 401) {
        this.fail(error, { phase: 'error' });
        return;
      }
      if (error.status === 403) {
        this.emit({ phase: 'executions', executionControl: { ...s.executionControl, denied: true },
          executionIssue: 'Tu rol no permite registrar esta acción.' });
        return;
      }
      const conflict = [404, 409].includes(error.status);
      const uncertain = !conflict && ![400, 413, 422, 429].includes(error.status);
      this.emit({ phase: 'executions', conflict, uncertain, executionIssue: conflict || uncertain
        ? 'No se pudo confirmar la acción. Conserva el motivo y actualiza antes de volver a intentar.'
        : 'La API rechazó la acción. Revisa los campos y la relación con la solicitud.' });
    }
  }
};

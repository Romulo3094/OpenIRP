import { evidencePage, taskEvidence } from './incident-evidence-api.js';
import { isUuid } from './home.js';
import { checkedText } from './playbook-drafts.js';
import { executionPath, validateExecution } from './incident-executions.js';

export const taskTransitions = {
  PENDING: ['InProgress', 'Blocked'],
  BLOCKED: ['Pending', 'InProgress'],
  IN_PROGRESS: ['Blocked', 'Completed']
};
export const transitionLabels = { Pending: 'Pendiente', InProgress: 'En curso', Blocked: 'Bloqueada', Completed: 'Completada' };
const wireStates = { Pending: 'PENDING', InProgress: 'IN_PROGRESS', Blocked: 'BLOCKED', Completed: 'COMPLETED' };

export function canEditExecutionTask(run, task, mode) {
  if (run.status !== 'IN_PROGRESS' || !Object.hasOwn(taskTransitions, task.status)) return false;
  if (mode === 'assignment') return task.status !== 'IN_PROGRESS' || !task.requiresApproval;
  return mode === 'state' && isUuid(task.assignedMembershipId);
}

export function executionTaskCommand(incident, run, editor, fields) {
  const task = run.tasks.find(row => row.id === editor.id);
  if (!task || !canEditExecutionTask(run, task, editor.mode) || incident.status !== 'IN_RESPONSE' ||
      run.organizationId !== incident.organizationId || run.incidentId !== incident.id ||
      run.incidentRevision !== incident.revision || !isUuid(run.id) || !isUuid(task.id) ||
      ![incident.revision, run.revision].every(value => Number.isSafeInteger(value) && value > 0 && value < Number.MAX_SAFE_INTEGER)) {
    throw new Error('Consulta de nuevo la ejecución y la tarea.');
  }
  const path = executionPath(incident.organizationId, incident.id) + '/' + run.id + '/tasks/' + task.id + '/' + editor.mode;
  const body = { expectedIncidentRevision: incident.revision, expectedExecutionRevision: run.revision,
    reason: checkedText(fields.reason, 'El motivo', 2000) };
  if (editor.mode === 'assignment') {
    if (fields.assignee === '') throw new Error('Selecciona un responsable o elige dejar la tarea sin responsable.');
    const membership = fields.assignee === 'unassigned' ? null : fields.assignee;
    if (membership === null ? task.status === 'IN_PROGRESS' :
        !editor.candidates.some(candidate => candidate.membershipId === membership)) {
      throw new Error('Selecciona un responsable disponible para esta tarea.');
    }
    body.assignedMembershipId = membership;
  } else {
    if (!taskTransitions[task.status].includes(fields.target)) throw new Error('Selecciona un estado disponible.');
    const evidence = fields.target === 'Completed' ? fields.evidence.trim() : '';
    if ((evidence && !editor.evidenceRows?.some(row => row.id === evidence)) || (fields.target === 'Completed' && task.requiresEvidence && !evidence)) {
      throw new Error('Selecciona una evidencia activa de esta tarea.');
    }
    body.targetState = fields.target;
    body.completionEvidenceId = evidence || null;
  }
  return { path, body, task, mode: editor.mode };
}

export function confirmTaskChange(result, run, command) {
  validateExecution(result, run.organizationId, run.incidentId, run.id);
  const { task, body, mode } = command;
  const updated = result.tasks.find(row => row.id === task.id);
  const assignment = mode === 'assignment';
  if (result.versionId !== run.versionId || result.playbookId !== run.playbookId || result.status !== 'IN_PROGRESS' ||
      result.revision !== run.revision + 1 || result.incidentRevision !== run.incidentRevision + 1 ||
      result.tasks.length !== run.tasks.length || !updated || updated.stepId !== task.stepId ||
      updated.changedAtRevision !== result.revision ||
      updated.status !== (assignment ? task.status : wireStates[body.targetState]) ||
      updated.assignedMembershipId !== (assignment ? body.assignedMembershipId : task.assignedMembershipId) ||
      updated.completionEvidenceId !== (body.completionEvidenceId ?? task.completionEvidenceId)) {
    throw new Error('La respuesta no confirma el cambio solicitado.');
  }
  return result;
}

export const executionTaskMethods = {
  async openExecutionTask(id, mode) {
    const s = this.state;
    const task = s.executionRun?.tasks.find(row => row.id === id);
    if (s.phase !== 'executions' || s.executionMode || s.executionLoading || s.conflict || s.uncertain ||
        !task || !canEditExecutionTask(s.executionRun, task, mode)) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '' });
    try {
      const path = executionPath(s.organization, s.item.id) + '/' + s.executionRun.id;
      const [ctx, result] = await Promise.all([
        this.api.incidentChangeContext(s.organization, s.item.id),
        this.api.request(path)
      ]);
      if (!this.current(generation)) return;
      const run = validateExecution(result, s.organization, s.item.id, s.executionRun.id);
      const selected = run.tasks.find(row => row.id === id);
      if (!ctx.canEdit || ctx.incident.status !== 'IN_RESPONSE' || ctx.incident.revision !== run.incidentRevision ||
          run.revision !== s.executionRun.revision || !selected || !canEditExecutionTask(run, selected, mode)) {
        this.emit({ executionIssue: 'La ejecución o las condiciones de edición cambiaron. Actualiza antes de continuar.' });
        return;
      }
      const page = mode === 'assignment' ? await this.api.incidentAssignees(s.organization, s.item.id) : null;
      if (!this.current(generation)) return;
      const evidence = mode === 'state' && selected.status === 'IN_PROGRESS' ? await evidencePage(this.api, ctx.incident) : null;
      if (!this.current(generation)) return;
      if (page && page.incidentRevision !== run.incidentRevision) {
        this.emit({ executionIssue: 'El incidente cambió al consultar responsables. Actualiza antes de continuar.' });
        return;
      }
      this.emit({ item: ctx.incident, executionRun: run, executionMode: 'task',
        executionTask: { id, mode, candidates: page?.items ?? [], nextSkip: page?.nextSkip ?? null,
          evidenceRows: taskEvidence(evidence?.items ?? [], run.id, id), evidenceNext: evidence?.nextSkip ?? null } });
    } catch (error) {
      if (this.current(generation)) {
        if (error.status === 403) this.emit({ executionDenied: true, executionIssue: 'Tu rol permite consultar tareas. Modificarlas requiere permiso de escritura.' });
        else this.executionFailure(error, 'No se pudo preparar el cambio de tarea. Actualiza las ejecuciones.');
      }
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async moreExecutionAssignees() {
    const s = this.state;
    const editor = s.executionTask;
    if (s.phase !== 'executions' || s.executionMode !== 'task' || editor.mode !== 'assignment' ||
        editor.nextSkip === null || s.executionLoading || s.conflict || s.uncertain) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '' });
    try {
      const page = await this.api.incidentAssignees(s.organization, s.item.id, editor.nextSkip);
      if (!this.current(generation)) return;
      if (page.incidentRevision !== s.executionRun.incidentRevision ||
          page.items.some(row => editor.candidates.some(known => known.membershipId === row.membershipId))) {
        this.emit({ conflict: true, executionIssue: 'Cambió la consulta de responsables. Actualiza antes de guardar.' });
      } else {
        this.emit({ executionTask: { ...editor, candidates: [...editor.candidates, ...page.items], nextSkip: page.nextSkip } });
      }
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudieron cargar más responsables.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async moreExecutionEvidence() {
    const s = this.state;
    const editor = s.executionTask;
    if (s.phase !== 'executions' || s.executionMode !== 'task' || editor.mode !== 'state' ||
        editor.evidenceNext === null || s.executionLoading || s.conflict || s.uncertain) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '' });
    try {
      const page = await evidencePage(this.api, s.item, editor.evidenceNext);
      if (!this.current(generation)) return;
      const candidates = taskEvidence(page.items, s.executionRun.id, editor.id);
      const existing = new Set(editor.evidenceRows.map(row => row.id));
      this.emit({ executionTask: { ...editor, evidenceRows: [...editor.evidenceRows, ...candidates.filter(row => !existing.has(row.id))],
        evidenceNext: page.nextSkip } });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudieron cargar más evidencias.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async saveExecutionTask(fields) {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode !== 'task' || s.executionLoading || s.conflict || s.uncertain) return;
    let command;
    try {
      command = executionTaskCommand(s.item, s.executionRun, s.executionTask, fields);
    } catch (error) {
      this.emit({ executionIssue: error.message });
      return;
    }
    const generation = this.generation;
    this.emit({ phase: 'saving-executions', executionIssue: '' });
    try {
      const response = await this.api.jsonCommand(command.path, 'PUT', command.body, () => this.current(generation));
      if (!this.current(generation)) return;
      const run = confirmTaskChange(response, s.executionRun, command);
      const item = { ...s.item, revision: run.incidentRevision };
      const page = { ...s.executionPage, items: s.executionPage.items.map(row =>
        row.id === run.id ? { ...row, revision: run.revision } : row) };
      this.emit({ phase: 'executions', item, executionRun: run, executionPage: page, executionTask: null, executionMode: null,
        executionIssue: command.mode === 'assignment' ? 'Responsable de la tarea actualizado.' : 'Estado de la tarea actualizado.' });
      this.saved(item);
    } catch (error) {
      if (!this.current(generation)) return;
      if ([401, 403].includes(error.status)) this.fail(error, { phase: 'error' });
      else {
        const conflict = [404, 409].includes(error.status);
        const uncertain = !conflict && ![400, 413, 422, 429].includes(error.status);
        const executionIssue = conflict
          ? 'El cambio fue rechazado. Actualiza para comprobar revisiones, responsable, dependencias, aprobación y evidencia.'
          : uncertain ? 'No se pudo confirmar el cambio. Actualiza la ejecución para comprobar si quedó registrado.'
            : 'El servidor rechazó el cambio. Revisa los campos.';
        this.emit({ phase: 'executions', conflict, uncertain, executionIssue });
      }
    }
  }
};

import { isUuid } from './home.js';
import { checkedText } from './playbook-drafts.js';
import { scopePath, validateCurrent, validatePage } from './playbooks.js';

export const runLabels = { IN_PROGRESS: 'En curso', COMPLETED: 'Completada', CANCELLED: 'Cancelada' };
export const taskLabels = { PENDING: 'Pendiente', IN_PROGRESS: 'En curso', BLOCKED: 'Bloqueada', COMPLETED: 'Completada', SKIPPED: 'Omitida' };
const positive = value => Number.isSafeInteger(value) && value > 0;
const nullableId = value => value === null || isUuid(value);
const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

export function validateRecommendations(result, incident) {
  const coverage = ['DeclaredAvailable', 'Unavailable', 'Unknown', 'InactiveCatalog'];
  if (result?.organizationId !== incident.organizationId || result.incidentId !== incident.id ||
      result.incidentRevision !== incident.revision || result.ruleVersion !== 'category-capabilities-v1' ||
      result.authorizesExecution !== false || !Array.isArray(result.items) ||
      new Set(result.items.map(row => row?.playbookId)).size !== result.items.length ||
      result.items.some((row, index) => !isUuid(row?.playbookId) || !isUuid(row.versionId) ||
        !positive(row.versionNumber) || !positive(row.playbookRevision) || row.rank !== index + 1 ||
        typeof row.title !== 'string' || !row.title.trim() || row.title.length > 200 ||
        !['PUBLIC', 'PRIVATE'].includes(row.visibility) ||
        !['NoRequiredCapabilities', 'DeclaredAvailable', 'Unknown', 'Gaps'].includes(row.requiredCoverage) ||
        !Array.isArray(row.requirements) || row.requirements.length > 300 ||
        row.requirements.some(req => !isUuid(req?.capabilityId) || !nullableId(req.stepId) ||
          typeof req.code !== 'string' || !req.code || !['Required', 'Recommended'].includes(req.level) ||
          !coverage.includes(req.coverage) || !['Available', 'Unavailable', 'Unknown'].includes(req.availability)))) {
    throw new Error('Recomendaciones inválidas o contexto desactualizado. Actualiza las ejecuciones.');
  }
  return result;
}

export function executionPath(organization, incident) {
  if (!isUuid(organization) || !isUuid(incident)) throw new Error('Identificadores de ejecución inválidos.');
  return `/api/organizations/${organization}/incidents/${incident}/executions`;
}

export function validateExecutionPage(page, skip) {
  if (!Array.isArray(page?.items) || page.items.length > 50 ||
      !(page.nextSkip === null || (page.items.length === 50 && page.nextSkip === skip + 50 && page.nextSkip <= 1000000)) ||
      page.items.some(row => !isUuid(row?.id) || !isUuid(row.versionId) || !Object.hasOwn(runLabels, row.status) ||
        !positive(row.revision) || !date(row.createdAt)) ||
      new Set(page.items.map(row => row.id)).size !== page.items.length) throw new Error('Listado de ejecuciones inválido.');
  return page;
}

export function validateExecution(run, organization, incident, id) {
  if (!isUuid(run?.id) || (id && run.id !== id) || run.organizationId !== organization || run.incidentId !== incident ||
      !isUuid(run.playbookId) || !isUuid(run.versionId) || !positive(run.versionNumber) ||
      typeof run.versionTitle !== 'string' || !['PUBLISHED', 'ARCHIVED'].includes(run.versionStatus) ||
      !Object.hasOwn(runLabels, run.status) || !positive(run.revision) || !positive(run.incidentRevision) ||
      !date(run.createdAt) || !Array.isArray(run.tasks) || run.tasks.length < 1 || run.tasks.length > 100 ||
      !Array.isArray(run.dependencies) || run.dependencies.length > 500 ||
      !Array.isArray(run.requirements) || run.requirements.length > 300) throw new Error('Ejecución inválida.');
  const tasks = new Set();
  const steps = new Set();
  for (const task of run.tasks) {
    if (!isUuid(task?.id) || tasks.has(task.id) || !isUuid(task.stepId) || steps.has(task.stepId) ||
        !positive(task.position) || !positive(task.changedAtRevision) || task.changedAtRevision > run.revision ||
        !Object.hasOwn(taskLabels, task.status) || !nullableId(task.assignedMembershipId) ||
        !nullableId(task.completionEvidenceId) || ['code', 'phase', 'instructions'].some(key => typeof task[key] !== 'string') ||
        ['isRequired', 'requiresApproval', 'requiresEvidence'].some(key => typeof task[key] !== 'boolean')) {
      throw new Error('Tareas de ejecución inválidas.');
    }
    tasks.add(task.id);
    steps.add(task.stepId);
  }
  if (run.dependencies.some(edge => !tasks.has(edge?.predecessorTaskId) || !tasks.has(edge?.successorTaskId) ||
      edge.predecessorTaskId === edge.successorTaskId) ||
      run.requirements.some(req => !isUuid(req?.capabilityId) || (req.stepId !== null && !steps.has(req.stepId)) ||
        !['Required', 'Recommended'].includes(req.level))) throw new Error('Referencias de ejecución inválidas.');
  return run;
}

export function startExecutionBody(incident, source, reason) {
  const scope = source.playbook.visibility === 'PUBLIC' ? 'public' : 'private';
  validateCurrent(source, incident.organizationId, scope, source.playbook.id);
  if (incident.status !== 'IN_RESPONSE' || !positive(incident.revision) ||
      incident.revision >= Number.MAX_SAFE_INTEGER || source.playbook.categoryId !== incident.categoryId || !source.steps.length) {
    throw new Error('Selecciona un playbook vigente de la categoría del incidente en respuesta.');
  }
  return { playbookId: source.playbook.id, versionId: source.versionId,
    expectedPlaybookRevision: source.playbook.revision, expectedIncidentRevision: incident.revision,
    reason: checkedText(reason, 'El motivo', 2000) };
}

export function confirmExecutionStart(run, incident, source) {
  validateExecution(run, incident.organizationId, incident.id);
  const stepTasks = new Map(run.tasks.map(task => [task.stepId, task]));
  const graph = edges => edges.map(([from, to]) => from + '/' + to).sort().join(',');
  const requirements = rows => rows.map(req => [req.capabilityId, req.stepId ?? '', req.level].join('/')).sort().join(',');
  if (run.status !== 'IN_PROGRESS' || run.revision !== 1 || run.incidentRevision !== incident.revision + 1 ||
      run.playbookId !== source.playbook.id || run.versionId !== source.versionId ||
      run.versionTitle !== source.playbook.title || run.versionNumber !== source.versionNumber || run.versionStatus !== 'PUBLISHED' ||
      run.tasks.length !== source.steps.length || source.steps.some(step => {
        const task = stepTasks.get(step.id);
        return !task || task.status !== 'PENDING' || task.assignedMembershipId !== null || task.completionEvidenceId !== null ||
          ['code', 'position', 'phase', 'instructions', 'isRequired', 'requiresApproval', 'requiresEvidence']
            .some(key => step[key] !== task[key]);
      }) ||
      graph(run.dependencies.map(edge => [edge.predecessorTaskId, edge.successorTaskId])) !==
        graph(source.dependencies.map(edge => [stepTasks.get(edge.predecessorId)?.id, stepTasks.get(edge.successorId)?.id])) ||
      requirements(run.requirements) !== requirements(source.requirements)) throw new Error('La respuesta no confirma la ejecución solicitada.');
  return run;
}

export const executionMethods = {
  async executionRecommendations() {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode !== 'select' || s.executionLoading || s.conflict || s.uncertain) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionRecommendations: null, executionIssue: '' });
    try {
      const result = await this.api.request(`/api/organizations/${s.organization}/incidents/${s.item.id}/playbook-recommendations`);
      const checked = validateRecommendations(result, s.item);
      if (this.current(generation)) this.emit({ executionRecommendations: checked });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudo confirmar la recomendación. Actualiza las ejecuciones.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async chooseRecommendedSource(id) {
    const s = this.state;
    const candidate = s.executionRecommendations?.items.find(row => row.playbookId === id);
    if (!candidate || s.phase !== 'executions' || s.executionMode !== 'select' || s.executionLoading || s.conflict || s.uncertain) return;
    const generation = this.generation;
    const scope = candidate.visibility === 'PUBLIC' ? 'public' : 'private';
    this.emit({ executionLoading: true, executionSource: null, executionIssue: '' });
    try {
      const path = scopePath(s.organization, scope).replace(/\/published$/, '');
      const source = validateCurrent(await this.api.request(path + '/' + id + '/current'), s.organization, scope, id);
      if (source.versionId !== candidate.versionId || source.playbook.revision !== candidate.playbookRevision ||
          source.playbook.categoryId !== s.item.categoryId) throw new Error('Publicación modificada.');
      if (this.current(generation)) this.emit({ executionSource: source });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'La publicación cambió o no está disponible. Actualiza las ejecuciones.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },
  async openExecutions(id = this.state.item?.id) {
    const { organization } = this.state;
    if (!id || this.state.phase.startsWith('saving')) return;
    const generation = this.newGeneration();
    this.emit({ ...this.empty(organization), phase: 'loading-executions' });
    try {
      const path = executionPath(organization, id);
      const [item, result] = await Promise.all([
        this.api.incident(organization, id),
        this.api.request(path + '?skip=0&limit=50')
      ]);
      if (!this.current(generation)) return;
      const page = validateExecutionPage(result, 0);
      this.emit({ phase: 'executions', item, executionPage: page, executionSkip: 0 });
    } catch (error) {
      if (this.current(generation)) this.fail(error, { phase: 'error' });
    }
  },

  async executionPageAt(skip) {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode || s.executionLoading || !Number.isSafeInteger(skip) || skip < 0 || skip > 1000000) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '' });
    try {
      const path = executionPath(s.organization, s.item.id);
      const result = await this.api.request(path + '?skip=' + skip + '&limit=50');
      if (this.current(generation)) this.emit({ executionPage: validateExecutionPage(result, skip), executionSkip: skip, executionRun: null });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudo consultar la página.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async executionDetail(id) {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode || s.executionLoading || !s.executionPage.items.some(row => row.id === id)) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '', executionRun: null });
    try {
      const result = await this.api.request(executionPath(s.organization, s.item.id) + '/' + id);
      if (this.current(generation)) this.emit({ executionRun: validateExecution(result, s.organization, s.item.id, id) });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudo consultar la ejecución.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  executionFailure(error, message) {
    if ([401, 403].includes(error.status)) this.fail(error, { phase: 'error' });
    else this.emit({ executionIssue: message });
  },

  async beginExecutionSelection() {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode || s.executionLoading || s.item.status !== 'IN_RESPONSE') return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionIssue: '', executionRun: null });
    try {
      const { incident: item, canEdit } = await this.api.incidentChangeContext(s.organization, s.item.id);
      if (!this.current(generation)) return;
      if (!canEdit || item.status !== 'IN_RESPONSE') {
        this.emit({ item, executionIssue: 'El inicio requiere permiso de escritura y un incidente En respuesta.' });
        return;
      }
      const readiness = await this.api.incidentReadiness(s.organization, item.id, item);
      if (!this.current(generation)) return;
      if (readiness.activeExecutionId) {
        const run = await this.api.request(executionPath(s.organization, item.id) + '/' + readiness.activeExecutionId);
        if (this.current(generation)) this.emit({ item, executionRun: validateExecution(run, s.organization, item.id, readiness.activeExecutionId),
          executionIssue: 'El incidente ya tiene una ejecución activa.' });
        return;
      }
      this.emit({ item, executionMode: 'select', executionScope: 'private' });
    } catch (error) {
      if (this.current(generation)) {
        if (error.status === 403) this.emit({ executionDenied: true, executionIssue: 'Tu rol permite consultar ejecuciones. Iniciar requiere permiso de escritura.' });
        else this.executionFailure(error, 'No se pudo confirmar que el incidente admita una ejecución. Actualiza la consulta.');
      }
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
    if (this.current(generation) && this.state.executionMode === 'select') await this.executionSources('private', 0);
  },

  async executionSources(scope, skip) {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode !== 'select' || s.executionLoading || s.conflict || s.uncertain ||
        !Number.isSafeInteger(skip) || skip < 0 || skip > 1000000) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionScope: scope, executionSourcePage: null, executionSource: null,
      executionSourceSkip: skip, executionIssue: '' });
    try {
      const path = scopePath(s.organization, scope);
      const result = await this.api.request(path + '?skip=' + skip + '&limit=50');
      if (this.current(generation)) this.emit({ executionSourcePage: validatePage(result, s.organization, scope, skip) });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudo consultar el catálogo. Actualiza las ejecuciones.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async chooseExecutionSource(id) {
    const s = this.state;
    if (s.phase !== 'executions' || s.executionMode !== 'select' || s.executionLoading || s.conflict || s.uncertain ||
        !s.executionSourcePage?.items.some(row => row.id === id && row.categoryId === s.item.categoryId)) return;
    const generation = this.generation;
    this.emit({ executionLoading: true, executionSource: null, executionIssue: '' });
    try {
      const path = scopePath(s.organization, s.executionScope).replace(/\/published$/, '');
      const result = await this.api.request(path + '/' + id + '/current');
      const source = validateCurrent(result, s.organization, s.executionScope, id);
      if (!this.current(generation)) return;
      if (source.playbook.categoryId !== s.item.categoryId || !source.steps.length) {
        this.emit({ executionIssue: 'La publicación ya no coincide con la categoría o no contiene pasos.' });
      } else this.emit({ executionSource: source });
    } catch (error) {
      if (this.current(generation)) this.executionFailure(error, 'No se pudo consultar la versión vigente. Actualiza las ejecuciones.');
    } finally {
      if (this.current(generation)) this.emit({ executionLoading: false });
    }
  },

  async startExecution(reason) {
    const s = this.state;
    if (s.phase !== 'executions' || !s.executionSource || s.executionLoading || s.conflict || s.uncertain) return;
    let body;
    try {
      body = startExecutionBody(s.item, s.executionSource, reason);
    } catch (error) {
      this.emit({ executionIssue: error.message });
      return;
    }
    const generation = this.generation;
    this.emit({ phase: 'saving-executions', executionIssue: '' });
    try {
      const path = executionPath(s.organization, s.item.id);
      const result = await this.api.jsonCommand(path, 'POST', body, () => this.current(generation));
      if (!this.current(generation)) return;
      const run = confirmExecutionStart(result, s.item, s.executionSource);
      const item = { ...s.item, revision: run.incidentRevision };
      this.emit({ phase: 'executions', item, executionMode: null, executionSource: null, executionSourcePage: null,
        executionRun: run, executionIssue: 'Ejecución iniciada. Las tareas se registraron como pendientes.' });
      this.saved(item);
    } catch (error) {
      if (!this.current(generation)) return;
      if ([401, 403].includes(error.status)) this.fail(error, { phase: 'error' });
      else {
        const conflict = [404, 409].includes(error.status);
        const uncertain = !conflict && ![400, 413, 422, 429].includes(error.status);
        const executionIssue = conflict ? 'Cambió el incidente o la publicación, o ya existe una ejecución activa. Actualiza antes de volver a iniciar.'
          : uncertain ? 'No pudimos confirmar el inicio. Actualiza las ejecuciones para comprobar si se registró.'
            : 'El servidor rechazó el inicio. Revisa el motivo y la publicación.';
        this.emit({ phase: 'executions', conflict, uncertain, executionIssue });
      }
    }
  }
};

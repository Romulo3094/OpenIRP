import { isUuid } from './home.js';
import { scopePath, validatePage } from './playbooks.js';
import { assistanceRoot, decisionBody, generationBody, operations, validateAiContext, validateAiPage, validateAssessment } from './incident-ai-api.js';

const root = (item, scope) => assistanceRoot(item, scope.runId, scope.taskId);
const historyPath = (item, scope) => root(item, scope) + operations[scope.mode].history;
const canReadWithoutContext = error => [403, 404, 409].includes(error.status);
const errorText = (error, fallback) => error.status === 409 && error.code === 'ai_context_too_large'
  ? 'La plantilla supera el tamaño admitido por la IA local. Selecciona un playbook más breve o continúa con el flujo manual; actualizar no reduce su tamaño.'
  : ({
  403: 'Tu rol o asignación no permite esta acción.',
  404: 'El recurso no está disponible en este contexto.',
  409: 'El contexto cambió o la acción ya no está disponible. Actualiza la consulta.',
  429: 'Hay demasiadas solicitudes. Espera antes de volver a consultar.'
})[error.status] ?? fallback;

async function preview(api, item, scope) {
  if (scope.mode === 'proposal' && !scope.source) return null;
  const query = scope.source ? '?' + new URLSearchParams({ playbook: scope.source.id, version: scope.source.currentPublishedVersionId }) : '';
  return validateAiContext(await api.request(root(item, scope) + operations[scope.mode].context + query), item, scope, scope.source);
}
async function history(api, item, scope, skip) {
  const page = await api.request(historyPath(item, scope) + '?skip=' + skip + '&limit=50');
  return validateAiPage(page, item, scope, skip);
}
async function catalog(api, item, sourceType, skip) {
  const page = validatePage(await api.request(scopePath(item.organizationId, sourceType) + '?skip=' + skip + '&limit=50'), item.organizationId, sourceType, skip);
  return { ...page, items: page.items.filter(row => row.categoryId === item.categoryId) };
}

export const aiMethods = {
  async openAi(mode, runId = null, taskId = null, label = '') {
    const s = this.state;
    const op = operations[mode];
    if (!s.item || !Object.hasOwn(operations, mode) || s.phase.startsWith('saving') ||
        (op.task ? !isUuid(runId) || !isUuid(taskId) : runId !== null || taskId !== null)) return;
    const generation = this.newGeneration();
    const scope = { mode, runId, taskId, label, sourceType: 'private', sourceSkip: 0, skip: 0, busy: true };
    this.emit({ ...this.empty(s.organization), phase: 'ai', item: s.item, ai: scope });
    try {
      const item = await this.api.incident(s.organization, s.item.id);
      let previewMessage = '';
      const [page, context, sources] = await Promise.all([
        history(this.api, item, scope, 0),
        preview(this.api, item, scope).catch(error => {
          if (!canReadWithoutContext(error)) throw error;
          previewMessage = errorText(error, 'La generación no está disponible.');
          return null;
        }),
        mode === 'proposal' ? catalog(this.api, item, 'private', 0) : null
      ]);
      if (this.current(generation)) this.emit({ item, ai: { ...scope, busy: false, page, context, sources, previewMessage } });
    } catch (error) {
      if (this.current(generation)) this.aiFailure(error, scope, 'No se pudo abrir la asistencia.');
    }
  },

  async backFromAi() {
    const { item, ai } = this.state;
    if (!item || !ai) return;
    if (!ai.runId) return this.open(item.id);
    const expectedGeneration = this.generation + 1;
    await this.openExecutions(item.id);
    if (this.current(expectedGeneration) && this.state.phase === 'executions') await this.executionDetail(ai.runId);
  },

  async changeAiSource(type, skip = 0) {
    const { ai, item } = this.state;
    if (this.state.phase !== 'ai' || ai.mode !== 'proposal' || ai.busy || !['private', 'public'].includes(type) ||
        !Number.isSafeInteger(skip) || skip < 0 || skip > 1000000) return;
    const generation = this.generation;
    const base = { ...ai, sourceType: type, sourceSkip: skip, sources: null, context: null, source: null, previewMessage: '', message: '' };
    this.emit({ ai: { ...base, busy: true } });
    try {
      const sources = await catalog(this.api, item, type, skip);
      if (this.current(generation)) this.emit({ ai: { ...base, sources } });
    } catch (error) {
      if (this.current(generation)) this.aiFailure(error, base, 'No se pudo consultar el catálogo.');
    }
  },

  async selectAiSource(id) {
    const { ai, item } = this.state;
    if (this.state.phase !== 'ai' || ai.busy || ai.blocked) return;
    const source = ai.sources?.items.find(row => row.id === id);
    const base = { ...ai, source, context: null, previewMessage: '', message: '' };
    if (!source) return this.emit({ ai: base });
    const generation = this.generation;
    this.emit({ ai: { ...base, busy: true } });
    try {
      const context = await preview(this.api, item, base);
      if (this.current(generation)) this.emit({ ai: { ...base, context } });
    } catch (error) {
      if (this.current(generation)) this.aiFailure(error, base, 'No se pudo consultar la versión. Actualiza antes de continuar.');
    }
  },

  async aiHistoryAt(skip) {
    const { ai, item } = this.state;
    if (this.state.phase !== 'ai' || ai.busy || !Number.isSafeInteger(skip) || skip < 0 || skip > 1000000) return;
    const generation = this.generation;
    this.emit({ ai: { ...ai, busy: true } });
    try {
      const page = await history(this.api, item, ai, skip);
      if (this.current(generation)) this.emit({ ai: { ...ai, skip, page, message: '' } });
    } catch (error) {
      if (this.current(generation)) this.aiFailure(error, ai, 'No se pudo consultar el historial.');
    }
  },

  async selectAiAssessment(id) {
    const { ai, item } = this.state;
    if (this.state.phase !== 'ai' || ai.busy || !ai.page?.items.some(row => row.id === id)) return;
    const generation = this.generation;
    this.emit({ ai: { ...ai, selected: null, busy: true } });
    try {
      const selected = validateAssessment(await this.api.request(historyPath(item, ai) + '/' + id), item, ai, id);
      if (this.current(generation)) this.emit({ ai: { ...ai, selected, message: '' } });
    } catch (error) {
      if (this.current(generation)) this.aiFailure(error, { ...ai, selected: null }, 'No se pudo abrir el resultado.');
    }
  },

  aiFailure(error, scope, fallback, blockWrite = false) {
    if ([401, 403, 404].includes(error.status) && error.status !== 404) {
      if (error.status === 401) return this.fail(error, { phase: 'error' });
      scope = { ...scope, context: null, page: null, selected: null };
    }
    this.emit({ phase: 'ai', ai: { ...scope, busy: false, blocked: blockWrite || scope.blocked, message: errorText(error, fallback) } });
  },

  async saveAi(action, reason) {
    const { ai, item } = this.state;
    if (this.state.phase !== 'ai' || ai.busy || ai.blocked) return;
    const generation = this.generation;
    const active = () => this.current(generation);
    let body, path;
    try {
      if (action === 'generate') {
        body = generationBody(item, ai, reason);
        path = root(item, ai) + operations[ai.mode].generate;
      } else {
        body = decisionBody(ai, ai.selected, action, reason);
        path = historyPath(item, ai) + '/' + ai.selected.id + '/' + (ai.mode === 'proposal' ? action : 'review');
      }
    } catch (error) {
      this.emit({ ai: { ...ai, message: error.message } });
      return;
    }
    this.emit({ phase: 'saving-ai', ai: { ...ai, message: action === 'generate' ? 'Consultando el modelo local…' : 'Registrando decisión…' } });
    try {
      const response = await this.api.jsonCommand(path, 'POST', body, active, action === 'generate' ? 105000 : undefined);
      if (!active()) return;
      let selected;
      if (action === 'generate') {
        selected = validateAssessment(response, item, ai);
        if (selected.kind !== operations[ai.mode].kind || selected.incidentRevision !== body.expectedIncidentRevision ||
            selected.contextToken !== body.expectedContext ||
            (ai.runId && selected.executionRevision !== body.expectedExecutionRevision) ||
            (ai.mode === 'proposal' && (selected.sourcePlaybookId !== body.playbookId || selected.sourceVersionId !== body.versionId ||
              selected.sourceRevision !== body.expectedPlaybookRevision))) throw new Error('Solicitud sin confirmar.');
      } else {
        const decision = { accept: 'ACCEPTED', reject: 'REJECTED', convert: 'CONVERTED' }[action];
        if (!isUuid(response?.id) || response.assessmentId !== ai.selected.id || response.decision !== decision ||
            response.incidentRevision !== body.expectedIncidentRevision || response.authorizesExecution !== false ||
            (ai.mode === 'proposal' && (response.authorizesPublication !== false ||
              (action === 'convert' && (!isUuid(response.targetPlaybookId) || !isUuid(response.targetVersionId)))))) throw new Error('Decisión sin confirmar.');
        const key = ai.mode === 'proposal' ? 'decision' : 'review';
        selected = { ...ai.selected, [key]: response };
      }
      const base = { ...ai, selected, skip: 0, page: null, message: action === 'generate' ? 'Consulta registrada.' : 'Decisión registrada.' };
      if (selected.outcome === 'STALE') base.context = null;
      this.emit({ phase: 'ai', ai: { ...base, busy: true } });
      try {
        // History rows are not decision authority. Read the current assessment and its scoped
        // review context after every confirmed mutation, before enabling a human decision.
        const [page, detail] = await Promise.all([
          history(this.api, item, ai, 0),
          this.api.request(historyPath(item, ai) + '/' + selected.id)
        ]);
        const hydrated = validateAssessment(detail, item, ai, selected.id);
        if (active()) this.emit({ ai: { ...base, busy: false, page, selected: hydrated } });
      } catch (error) {
        if (active()) this.aiFailure(error, base, 'La acción quedó registrada. Actualiza para consultar el historial.', true);
      }
    } catch (error) {
      if (active()) this.aiFailure(error, ai, 'No se pudo confirmar la acción. Actualiza el historial antes de volver a intentarlo.',
        ![400, 403, 413, 422, 429].includes(error.status));
    }
  }
};

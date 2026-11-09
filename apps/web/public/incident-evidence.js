import { isUuid } from './home.js';
import { checkedText } from './playbook-drafts.js';
import { executionPath, validateExecution } from './incident-executions.js';
import { evidencePage, evidencePath, registration, reviewCommand, validateEvidence, validateFile, validateReviews } from './incident-evidence-api.js';

const reviewPath = run => executionPath(run.organizationId, run.incidentId) + '/' + run.id;
const selectedPath = (item, row) => evidencePath(item) + '/' + row.id;

function failure(error, fallback) {
  return ({
    400: 'La API rechazó los datos. Revisa los campos y la declaración de revisión propia.',
    403: 'Tu rol no permite realizar esta operación.',
    404: 'La evidencia no está disponible en esta organización o ya no tienes acceso.',
    409: 'Cambió el contexto o la evidencia ya no admite esta operación. Actualiza antes de volver a intentar.',
    413: 'El archivo o el formulario excede el límite permitido.',
    415: 'El formato o el contenido del archivo no coincide con los tipos permitidos.',
    422: 'La API rechazó los datos de la operación.',
    429: 'Demasiadas solicitudes. Espera antes de intentarlo de nuevo.'
  })[error.status] ?? fallback;
}

async function runEvidence(api, item, runId) {
  if (!runId) return {};
  const root = executionPath(item.organizationId, item.id) + '/' + runId;
  const [result, support, history] = await Promise.all([
    api.request(root), api.request(root + '/evidence-readiness'),
    api.request(root + '/operational-reviews?afterRevision=0&limit=50').catch(error => {
      if (error.status === 403) return null;
      throw error;
    })
  ]);
  const run = validateExecution(result, item.organizationId, item.id, runId);
  if (run.incidentRevision !== item.revision || support?.executionId !== runId || support.versionId !== run.versionId ||
      support.executionRevision !== run.revision || support.incidentRevision !== item.revision ||
      !Array.isArray(support.tasks) || support.tasks.length !== run.tasks.length ||
      !run.tasks.every(task => support.tasks.some(row => row.taskId === task.id && row.taskStatus === task.status))) {
    throw new Error('La ejecución cambió durante la consulta.');
  }
  return { run, support, history: history && validateReviews(history, item, run, 0) };
}

export const evidenceMethods = {
  async openEvidence(runId = null, taskId = null, message = '', skip = 0, selection = null) {
    const s = this.state;
    if (!s.item || s.phase.startsWith('saving') || runId && !isUuid(runId) || taskId && !isUuid(taskId)) return;
    const g = this.newGeneration();
    const org = s.organization;
    const incidentId = s.item.id;
    this.emit({ ...this.empty(org), phase: 'loading-evidence', item: s.item, evidence: { runId, taskId, skip } });
    try {
      const item = await this.api.incident(org, incidentId);
      const [page, scope] = await Promise.all([evidencePage(this.api, item, skip), runEvidence(this.api, item, runId)]);
      if (!this.current(g)) return;
      if (taskId && !scope.run?.tasks.some(task => task.id === taskId)) throw new Error('Tarea fuera de la ejecución.');
      this.emit({ phase: 'evidence', item, evidence: { ...scope, runId, taskId, skip, page, message } });
      if (selection) await this.selectEvidence(selection);
    } catch (error) {
      if (!this.current(g)) return;
      if (error.status === 401) return this.fail(error, { phase: 'error' });
      this.emit({ phase: 'evidence', evidence: { runId, taskId, skip, message: failure(error, 'No se pudieron consultar las evidencias. Actualiza para volver a intentar.') } });
    }
  },

  async backFromEvidence() {
    const { item, evidence } = this.state;
    if (!item || !evidence) return;
    if (!evidence.runId) return this.open(item.id);
    await this.openExecutions(item.id);
    if (this.state.phase === 'executions' && this.state.item.id === item.id) await this.executionDetail(evidence.runId);
  },

  async selectEvidence(id) {
    const s = this.state;
    if (s.phase !== 'evidence' || s.evidence.busy || !isUuid(id)) return;
    const g = this.generation;
    const ctx = s.evidence;
    const path = evidencePath(s.item) + '/' + id;
    this.emit({ evidence: { ...ctx, selected: null, busy: true } });
    try {
      const [data, events] = await Promise.all([this.api.request(path), this.api.request(path + '/events?afterRevision=0&limit=50')]);
      const row = validateEvidence(data, s.item, id);
      if (!Array.isArray(events) || events.length > 50 || events.some(e => typeof e.reason !== 'string' || !Number.isSafeInteger(e.revision))) {
        throw new Error('Historial de evidencia inválido.');
      }
      let file = null;
      let fileEvents = [];
      if (row.kind === 'FILE') {
        const [metadata, history] = await Promise.all([
          this.api.request(path + '/file'), this.api.request(path + '/file/events?afterRevision=0&limit=100')
        ]);
        file = validateFile(metadata, row);
        if (!Array.isArray(history) || history.length > 100 || history.some(event =>
          !Number.isSafeInteger(event.revision) || typeof event.reason !== 'string' || typeof event.state !== 'string')) {
          throw new Error('Historial de archivo inválido.');
        }
        fileEvents = history;
      }
      if (this.current(g)) this.emit({ evidence: { ...ctx, selected: { row, events, file, fileEvents } } });
    } catch (error) {
      if (!this.current(g)) return;
      if (error.status === 401) return this.fail(error, { phase: 'error' });
      this.emit({ evidence: { ...ctx, selected: null, message: failure(error, 'No se pudo abrir la evidencia.') } });
    }
  },

  async moreOperationalReviews() {
    const s = this.state;
    const ctx = s.evidence;
    if (s.phase !== 'evidence' || ctx.busy || !ctx.history?.nextRevision) return;
    const g = this.generation;
    const after = ctx.history.nextRevision;
    this.emit({ evidence: { ...ctx, busy: true } });
    try {
      const page = validateReviews(await this.api.request(reviewPath(ctx.run) + '/operational-reviews?afterRevision=' + after + '&limit=50'), s.item, ctx.run, after);
      if (page.contextToken !== ctx.history.contextToken) throw new Error('Contexto modificado.');
      if (this.current(g)) this.emit({ evidence: { ...ctx, history: { ...page, items: [...ctx.history.items, ...page.items] } } });
    } catch (error) {
      if (!this.current(g)) return;
      if (error.status === 401) return this.fail(error, { phase: 'error' });
      this.emit({ evidence: { ...ctx, history: null, message: failure(error, 'Actualiza la ejecución para volver a consultar su historial de revisión.') } });
    }
  },

  async saveEvidence(action, fields) {
    const s = this.state;
    const ctx = s.evidence;
    if (s.phase !== 'evidence' || ctx.busy || !ctx.page || ctx.blocked) return;
    const g = this.generation;
    const selected = ctx.selected;
    const current = () => this.current(g);
    let path, form, body;
    try {
      if (action === 'register') {
        const task = ctx.run?.tasks.find(row => row.id === fields.taskId);
        if (fields.taskId && (!task || task.status === 'COMPLETED' || ctx.run.status !== 'IN_PROGRESS')) throw new Error('Selecciona una tarea disponible.');
        ({ path, form, data: body } = registration(s.item, task && { id: task.id, executionId: ctx.run.id }, fields));
      } else {
        const { row, file } = selected;
        path = selectedPath(s.item, row);
        const reason = checkedText(fields.reason, 'El motivo', 2000);
        if (action === 'withdraw' && row.status === 'ACTIVE') {
          path += '/withdrawal';
          body = { expectedEvidenceRevision: row.revision, reason };
        } else if (['verification', 'recovery'].includes(action) && row.status === 'ACTIVE' && file) {
          path += '/file/' + action;
          body = { expectedFileRevision: file.revision, reason };
        } else if (action === 'review') {
          body = reviewCommand(s.item, ctx.run, row, ctx.history, fields);
          path = reviewPath(ctx.run) + '/tasks/' + row.taskId + '/operational-reviews';
        } else throw new Error('Esta operación no está disponible.');
      }
    } catch (error) {
      this.emit({ evidence: { ...ctx, message: error.message } });
      return;
    }
    this.emit({ phase: 'saving-evidence', evidence: { ...ctx, message: 'Guardando…' } });
    try {
      const result = form ? await this.api.multipartCommand(path, form, current) : await this.api.jsonCommand(path, 'POST', body, current);
      if (!current()) return;
      let id = selected?.row.id;
      let message = 'Operación registrada.';
      if (action === 'register' || action === 'withdraw') {
        const receipt = form ? result.registration : result;
        const row = validateEvidence(receipt.evidence, s.item, action === 'withdraw' ? id : receipt.evidence?.id);
        if (action === 'register') {
          const kind = form ? 'FILE' : body.kind.toUpperCase();
          if (row.status !== 'ACTIVE' || row.kind !== kind || row.classification !== body.classification.toUpperCase() ||
              row.executionId !== body.executionId || row.taskId !== body.taskId || receipt.incidentRevision !== s.item.revision + 1) throw new Error('Registro sin confirmar.');
        } else if (row.status !== 'WITHDRAWN' || row.revision !== selected.row.revision + 1) throw new Error('Retiro sin confirmar.');
        id = row.id;
        message = action === 'withdraw' ? 'Evidencia retirada.' : 'Evidencia registrada.';
        if (form && validateFile(result.file, row).state !== 'AVAILABLE') message = 'Evidencia registrada. El archivo aún no está disponible para descargar.';
      } else if (action === 'review') {
        if (!isUuid(result?.id) || result.taskId !== selected.row.taskId || result.evidenceId !== id ||
            result.accepted !== body.accepted || result.incidentRevision !== s.item.revision + 1 ||
            result.contextToken !== body.expectedContext || result.kind !== body.kind.toUpperCase()) throw new Error('Revisión sin confirmar.');
        message = 'Revisión operativa registrada.';
      } else {
        validateFile(result, selected.row);
        if (action === 'verification') message = result.physicalIntegrityVerified
          ? 'Integridad física verificada. Se mantiene la revisión humana.'
          : 'La verificación no confirmó la integridad física del archivo.';
        if (action === 'recovery') message = result.state === 'AVAILABLE' ? 'Archivo disponible.' : 'El archivo sigue sin estar disponible.';
      }
      this.emit({ phase: 'evidence', evidence: { ...ctx, message } });
      if (action === 'register' || action === 'review') this.saved(s.item);
      await this.openEvidence(ctx.runId, ctx.taskId, message, ctx.skip, id);
    } catch (error) {
      if (!current()) return;
      if (error.status === 401) return this.fail(error, { phase: 'error' });
      const blocked = ![400, 403, 413, 415, 422, 429].includes(error.status);
      this.emit({ phase: 'evidence', evidence: { ...ctx, blocked, message: failure(error, 'No se pudo confirmar la operación. Actualiza antes de volver a intentar.') } });
    }
  }
};

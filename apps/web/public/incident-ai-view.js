import { operations } from './incident-ai-api.js';
import { controlText } from './playbook-controls.js';

const $ = id => document.getElementById('ai-' + id);
const text = (id, value) => { $(id).textContent = value; };
const labels = Object.fromEntries(Object.values(operations).map(op => [op.kind, op.label]));
const outcomes = { VALID: 'Resultado disponible', INVALID: 'Respuesta inválida', UNAVAILABLE: 'Modelo no disponible', STALE: 'Contexto cambiado durante la consulta' };
const decisions = { ACCEPTED: 'Aceptada', REJECTED: 'Rechazada', CONVERTED: 'Convertida en borrador privado' };
const errors = { ai_disabled: 'La IA local está desactivada en la API.', ai_busy: 'El modelo local está ocupado.',
  ai_timeout: 'El modelo local superó el tiempo disponible.', ai_local_model_missing: 'El modelo aprobado no está instalado.',
  ai_context_too_large: 'El contexto supera el tamaño admitido por la IA local. Usa una plantilla más breve o continúa con el flujo manual.',
  ai_context_changed: 'Consulta nuevamente el contexto antes de generar otra sugerencia.' };
const inputs = {
  category: 'Categoría', status: 'Estado', severity: 'Severidad', maximumSeverity: 'Severidad máxima',
  confidentiality: 'Confidencialidad', integrity: 'Integridad', availability: 'Disponibilidad',
  scope: 'Alcance', operationalImpact: 'Impacto operativo', criticality: 'Criticidad', stepCode: 'Código del paso',
  phase: 'Fase', instructions: 'Instrucciones', taskStatus: 'Estado de la tarea', isRequired: 'Paso obligatorio',
  requiresApproval: 'Requiere aprobación', requiresEvidence: 'Requiere evidencia', controls: 'Controles obligatorios',
  text: 'Control', beforeAction: 'Antes de', source: 'Fuente', terms: 'Palabras comprobadas en la respuesta',
  capabilities: 'Capacidades', predecessors: 'Dependencias previas', executions: 'Conteos de ejecuciones', tasks: 'Conteos de tareas',
  steps: 'Pasos', dependencies: 'Dependencias', requirements: 'Requisitos', incident: 'Contexto del incidente',
  code: 'Código', level: 'Nivel', requirement: 'Requisito', active: 'Activa', position: 'Posición',
  predecessorCode: 'Paso previo', successorCode: 'Paso sucesor', total: 'Total', completed: 'Completadas',
  cancelled: 'Canceladas', pending: 'Pendientes', blocked: 'Bloqueadas', inProgress: 'En curso', skipped: 'Omitidas'
};

function display(value) {
  if (value === null) return 'Sin dato';
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (Array.isArray(value)) return value.map(display).join('\n\n') || 'Ninguno';
  if (typeof value === 'object') return Object.entries(value).filter(([key]) => key !== 'schemaVersion')
    .map(([key, field]) => (inputs[key] ?? key) + ' · ' + display(field)).join('\n');
  return ({REGISTERED:'Registrado',UNDER_EVALUATION:'En evaluación',IN_RESPONSE:'En respuesta',RESOLVED:'Resuelto',CLOSED:'Cerrado',DISCARDED:'Descartado',PENDING:'Pendiente',IN_PROGRESS:'En curso',COMPLETED:'Completado',CANCELLED:'Cancelado',Low:'Baja',Medium:'Media',High:'Alta',Critical:'Crítica',REQUIRED:'Obligatoria',RECOMMENDED:'Recomendada'})[value] ?? String(value);
}
function listItem(parent, heading, body) {
  const row = document.createElement('li');
  const title = document.createElement('strong');
  title.textContent = heading;
  row.append(title);
  if (body) {
    const content = document.createElement('p');
    content.className = 'incident-preserve';
    content.textContent = body;
    row.append(content);
  }
  parent.append(row);
  return row;
}
function date(value) { return new Date(value).toLocaleString('es-CL'); }
function resultStatus(row) {
  const decision = row.review ?? row.decision;
  return [outcomes[row.outcome], row.outcome === 'VALID' && (row.isCurrent ? 'Vigente' : 'Histórica'),
    decision ? decisions[decision.decision] : row.outcome === 'VALID' && 'Pendiente de revisión'].filter(Boolean).join(' · ');
}

export class IncidentAiView {
  constructor(view) {
    this.view = view;
    this.key = '';
    this.resultKey = '';
    const controller = view.controller;
    document.getElementById('detail-ai-summary').addEventListener('click', () => void controller.openAi('summary'));
    document.getElementById('detail-ai-proposal').addEventListener('click', () => void controller.openAi('proposal'));
    $('back').addEventListener('click', () => { if (this.confirmLeave()) void controller.backFromAi(); });
    $('refresh').addEventListener('click', () => {
      const { mode, runId, taskId, label } = view.state.ai;
      if (this.confirmLeave()) void controller.openAi(mode, runId, taskId, label);
    });
    $('source-type').addEventListener('change', () => {
      if (!this.confirmLeave()) { $('source-type').value = view.state.ai.sourceType; return; }
      $('generate-reason').value = '';
      void controller.changeAiSource($('source-type').value);
    });
    $('source').addEventListener('change', () => {
      if (!this.confirmLeave()) { $('source').value = view.state.ai.source?.id ?? ''; return; }
      $('generate-reason').value = '';
      void controller.selectAiSource($('source').value);
    });
    $('source-prev').addEventListener('click', () => this.sourcePage(view.state.ai.sourceSkip - 50));
    $('source-next').addEventListener('click', () => this.sourcePage(view.state.ai.sources.nextSkip));
    $('prev').addEventListener('click', () => void controller.aiHistoryAt(view.state.ai.skip - 50));
    $('next').addEventListener('click', () => void controller.aiHistoryAt(view.state.ai.page.nextSkip));
    $('generate-form').addEventListener('submit', event => {
      event.preventDefault();
      void controller.saveAi('generate', $('generate-reason').value);
    });
    $('open-draft').addEventListener('click', () => {
      const row = this.view.state.ai?.selected;
      if (!this.view.saving && row?.decision?.decision === 'CONVERTED' && this.confirmLeave()) this.view.callbacks.openDraft?.(row.decision.targetPlaybookId);
    });
    $('decision').addEventListener('change', () => { $('decision-effect').hidden = $('decision').value !== 'convert'; });
    $('decision-form').addEventListener('submit', event => {
      event.preventDefault();
      void controller.saveAi($('decision').value, $('decision-reason').value);
    });
  }

  confirmLeave() {
    return !this.view.saving && (!$('generate-reason').value && !$('decision-reason').value ||
      window.confirm('Se descartará el motivo aún no guardado. ¿Quieres continuar?'));
  }

  sourcePage(skip) {
    if (!this.confirmLeave()) return;
    $('generate-reason').value = '';
    void this.view.controller.changeAiSource(this.view.state.ai.sourceType, skip);
  }

  render(s) {
    const visible = ['ai', 'saving-ai'].includes(s.phase);
    document.getElementById('incident-ai').hidden = !visible;
    const scope = visible ? s.ai : null;
    const key = scope ? [s.organization, s.item.id, scope.mode, scope.runId, scope.taskId].join('/') : '';
    const fresh = key !== this.key;
    if (fresh) {
      $('generate-form').reset();
      $('decision-form').reset();
      $('preview').open = false;
    }
    this.key = key;
    for (const id of ['input', 'output', 'rows']) $(id).replaceChildren();
    if (!visible) {
      for (const id of ['scope', 'message', 'preview-message', 'result-title', 'result-status', 'decision-receipt']) text(id, '');
      $('source').replaceChildren();
      this.resultKey = '';
      return;
    }
    const op = operations[scope.mode];
    const saving = s.phase === 'saving-ai';
    const busy = saving || scope.busy;
    const locked = busy || scope.blocked;
    for (const id of ['incident-new', 'incident-refresh', 'incident-back']) document.getElementById(id).hidden = true;
    const heading = document.getElementById('incident-title');
    heading.textContent = op.label + ' con IA local';
    document.getElementById('incident-subtitle').textContent = 'Asistencia supervisada · qwen3:4b-instruct sin razonamiento';
    if (fresh) heading.focus();
    text('scope', [s.item.title, scope.label, scope.context && 'Revisión del incidente ' + scope.context.incidentRevision,
      scope.context?.executionRevision && 'Revisión de la ejecución ' + scope.context.executionRevision].filter(Boolean).join(' · '));
    text('message', scope.message || (scope.busy ? 'Consultando…' : ''));
    text('preview-message', scope.previewMessage ?? '');
    $('back').disabled = saving;
    text('back', scope.runId ? 'Volver a la ejecución' : 'Volver al detalle del incidente');
    $('refresh').disabled = busy;
    $('sources').hidden = scope.mode !== 'proposal' || !scope.page;
    $('sources').disabled = locked;
    if (scope.mode === 'proposal') {
      $('source-type').value = scope.sourceType;
      const source = $('source');
      source.replaceChildren(new Option(scope.sources?.items.length ? 'Selecciona un playbook' : 'Sin playbooks compatibles en esta página', ''),
        ...(scope.sources?.items ?? []).map(row => new Option(row.title, row.id)));
      source.value = scope.source?.id ?? '';
      $('source-prev').disabled = scope.sourceSkip === 0;
      $('source-next').disabled = scope.sources?.nextSkip == null;
    }
    $('preview').hidden = !scope.context;
    for (const [name, value] of Object.entries(scope.context?.input ?? {})) {
      if (name !== 'schemaVersion') listItem($('input'), inputs[name] ?? name, display(value));
    }
    $('generate-form').hidden = !scope.context;
    $('generate-fields').disabled = locked;
    if (scope.message === 'Consulta registrada.') $('generate-reason').value = '';
    $('history').hidden = !scope.page;
    if (scope.page && !scope.page.items.length) listItem($('rows'), 'Todavía no hay consultas registradas.');
    for (const row of scope.page?.items ?? []) {
      const entry = listItem($('rows'), labels[row.kind] + ' · ' + resultStatus(row), date(row.occurredAt));
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = 'Ver resultado';
      button.disabled = busy;
      button.addEventListener('click', () => {
        if ($('decision-reason').value && !window.confirm('Se descartará la decisión aún no guardada. ¿Quieres continuar?')) return;
        void this.view.controller.selectAiAssessment(row.id);
      });
      entry.append(button);
    }
    $('prev').disabled = busy || scope.skip === 0;
    $('next').disabled = busy || scope.page?.nextSkip == null;
    this.renderResult(scope, locked);
  }

  renderResult(scope, locked) {
    const row = scope.selected;
    $('result').hidden = !row;
    $('open-draft').hidden = !row || row.decision?.decision !== 'CONVERTED';
    $('open-draft').disabled = locked;
    const key = row?.id ?? '';
    const fresh = key !== this.resultKey;
    this.resultKey = key;
    if (fresh) $('decision-form').reset();
    if (!row) return;
    text('result-title', labels[row.kind]);
    text('result-status', [resultStatus(row), row.model, (row.durationMs / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' s',
      'Revisión del incidente ' + row.incidentRevision].join(' · '));
    if (row.outcome === 'VALID') {
      if (row.recommendation) listItem($('output'), row.recommendation.stepCode, row.recommendation.guidance);
      // Los controles vienen del playbook, no del modelo: se muestran completos para contrastar la sugerencia.
      const controls = row.kind === 'ADAPT_STEP' ? scope.context?.input.controls : null;
      if (controls?.length) listItem($('output'), 'Controles obligatorios del paso según el playbook', controls.map(controlText).join('\n'));
      if (row.summary) listItem($('output'), 'Resumen', row.summary.overview);
      for (const step of row.notes?.steps ?? []) {
        const entry = listItem($('output'), step.stepCode, step.guidance);
        const sameSource = scope.context?.contextToken === row.contextToken && scope.context?.playbookId === row.sourcePlaybookId && scope.context?.versionId === row.sourceVersionId;
        const original = sameSource ? scope.context.input.steps?.find(source => source.code === step.stepCode) : null;
        if (original) {
          const comparison=document.createElement('details');comparison.className='ux-technical';
          const heading=document.createElement('summary');heading.textContent='Comparar con las instrucciones originales';
          const body=document.createElement('p');body.className='incident-preserve';body.textContent=original.instructions;
          comparison.append(heading,body);entry.append(comparison);
        }
      }
      const data = row.recommendation ?? row.summary ?? row.notes;
      for (const [name, entries] of [['Advertencias', data.cautions], ['Supuestos', data.assumptions], ['Datos desconocidos', data.unknowns]]) {
        if (entries?.length) listItem($('output'), name, entries.join('\n'));
      }
    } else {
      listItem($('output'), errors[row.errorCode] ?? 'No se obtuvo una sugerencia utilizable.', 'Puedes continuar con el flujo manual.');
    }
    const receipt = row.review ?? row.decision;
    text('decision-receipt', receipt ? [decisions[receipt.decision], receipt.reason,
      receipt.targetPlaybookId && 'ID del borrador · ' + receipt.targetPlaybookId].filter(Boolean).join('\n') : '');
    const context = scope.mode === 'proposal' ? row.decisionContext : row.reviewContext;
    const options = [];
    if (!receipt && row.outcome === 'VALID') {
      if (context?.canAccept && row.isCurrent) options.push(new Option('Aceptar sugerencia', 'accept'));
      if (context?.canConvert && row.isCurrent) options.push(new Option('Crear borrador privado', 'convert'));
      if (context?.canReject) options.push(new Option('Rechazar', 'reject'));
    }
    const select = $('decision');
    const previous = select.value;
    select.replaceChildren(new Option('Selecciona una decisión', ''), ...options);
    select.value = options.some(option => option.value === previous) ? previous : '';
    $('decision-effect').hidden = select.value !== 'convert';
    $('decision-form').hidden = !options.length;
    $('decision-fields').disabled = locked;
    if (receipt) $('decision-reason').value = '';
    if (fresh) $('result-title').focus();
  }
}

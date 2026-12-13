import { evidenceLabel, evidencePath } from './incident-evidence-api.js';

const $ = id => document.getElementById('evidence-' + id);
const text = (id, value) => { $(id).textContent = value; };
const kinds = { TEXT: 'Texto', REFERENCE: 'Referencia HTTPS', FILE: 'Archivo' };
const classes = { INTERNAL: 'Interna', CONFIDENTIAL: 'Confidencial', RESTRICTED: 'Restringida' };
const fileStates = { AVAILABLE: 'Disponible', STAGED: 'En preparación', PENDING: 'Pendiente', FAILED: 'Falló la carga', QUARANTINED: 'En cuarentena' };
const supportLabels = {
  AccessRestricted: 'Acceso restringido', NotRequired: 'Sin requisito de evidencia',
  AwaitingCompletion: 'Pendiente de completar', SkippedNeedsReview: 'Omisión por revisar',
  MissingCompletionReference: 'Sin referencia de cierre', InvalidCompletionReference: 'Referencia inválida',
  Withdrawn: 'Evidencia retirada', FileUnavailable: 'Archivo no disponible', MetadataAvailable: 'Respaldo registrado'
};
const headings = { register: 'Registrar evidencia', withdraw: 'Retirar evidencia', review: 'Registrar revisión operativa',
  verification: 'Verificar archivo', recovery: 'Recuperar archivo' };

function listItem(parent, title, detail) {
  const row = document.createElement('li');
  const heading = document.createElement('strong');
  heading.textContent = title;
  row.append(heading);
  if (detail) {
    const p = document.createElement('p');
    p.className = 'incident-preserve';
    p.textContent = detail;
    row.append(p);
  }
  parent.append(row);
  return row;
}

export class IncidentEvidenceView {
  constructor(view) {
    this.view = view;
    this.action = null;
    const controller = view.controller;
    document.getElementById('detail-evidence').addEventListener('click', () => void controller.openEvidence());
    $('back').addEventListener('click', () => { if (this.confirmLeave()) void controller.backFromEvidence(); });
    $('refresh').addEventListener('click', () => this.page(view.state.evidence.skip));
    $('prev').addEventListener('click', () => this.page(view.state.evidence.skip - 50));
    $('next').addEventListener('click', () => this.page(view.state.evidence.page.nextSkip));
    $('review-more').addEventListener('click', () => void controller.moreOperationalReviews());
    for (const [button, action] of Object.entries({ new: 'register', withdraw: 'withdraw', review: 'review', verify: 'verification', recover: 'recovery' })) {
      $(button).addEventListener('click', () => this.edit(action));
    }
    $('form-cancel').addEventListener('click', () => { if (this.confirmLeave()) this.edit(null, true); });
    $('form').addEventListener('change', () => this.fields());
    $('form').addEventListener('submit', event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData($('form')));
      if (this.action === 'review') data.kind = data.reviewKind;
      void controller.saveEvidence(this.action, data);
    });
  }

  confirmLeave() {
    if (this.view.saving) return false;
    const data = new FormData($('form'));
    const dirty = this.action && (['title', 'content', 'reason', 'method', 'assessment', 'procedure', 'justification'].some(key => data.get(key)?.trim()) || data.get('file')?.size);
    return !dirty || window.confirm('Se descartará el formulario de evidencia. ¿Quieres continuar?');
  }

  page(skip) {
    const ctx = this.view.state.evidence;
    if (this.confirmLeave()) void this.view.controller.openEvidence(ctx.runId, ctx.taskId, '', skip);
  }

  edit(action, discard = false) {
    if (!discard && !this.confirmLeave()) return;
    $('form').reset();
    this.action = action;
    const ctx = this.view.state.evidence;
    if (action === 'register') {
      const tasks = ctx.run?.status === 'IN_PROGRESS' ? ctx.run.tasks.filter(row => row.status !== 'COMPLETED') : [];
      const select = $('form').elements.taskId;
      select.replaceChildren(new Option('Incidente', ''), ...tasks.map(row => new Option('Tarea ' + row.code, row.id)));
      select.value = tasks.some(row => row.id === ctx.taskId) ? ctx.taskId : '';
    }
    if (action === 'review') {
      const row = ctx.selected.row;
      const task = ctx.run.tasks.find(task => task.id === row.taskId);
      const select = $('form').elements.reviewKind;
      select.replaceChildren(new Option('Procedimiento alternativo', 'Alternative'));
      if (task.status === 'COMPLETED' && task.completionEvidenceId === row.id) {
        select.prepend(new Option('Evidencia de finalización', 'Evidence'));
        select.value = 'Evidence';
      }
    }
    this.renderForm(false);
    if (action) $('form-title').focus();
  }

  fields() {
    const fields = $('form').elements;
    $('file-field').hidden = fields.kind.value !== 'File';
    $('content-field').hidden = fields.kind.value === 'File';
    $('procedure-field').hidden = fields.reviewKind.value !== 'Alternative';
    $('justification-field').hidden = fields.relationship.value !== 'self';
  }

  renderForm(locked) {
    $('form').hidden = !this.action;
    $('fields').disabled = locked;
    $('form-cancel').disabled = this.view.saving;
    $('register-fields').hidden = this.action !== 'register';
    $('review-fields').hidden = this.action !== 'review';
    $('form-effect').hidden = this.action !== 'withdraw';
    text('form-effect', this.action === 'withdraw' ? 'El retiro bloquea el uso y la descarga. El archivo se conserva en almacenamiento privado.' : '');
    text('form-title', headings[this.action] ?? '');
    $('form').querySelector('[type=submit]').classList.toggle('ux-danger', this.action === 'withdraw');
    this.fields();
  }

  render(s) {
    const visible = ['loading-evidence', 'evidence', 'saving-evidence'].includes(s.phase);
    document.getElementById('incident-evidence').hidden = !visible;
    if (!visible || s.phase === 'loading-evidence') {
      this.action = null;
      $('form').reset();
    }
    for (const id of ['list', 'events', 'file-events', 'support', 'review-history']) $(id).replaceChildren();
    const download = $('download');
    download.removeAttribute('href');
    download.hidden = true;
    if (!visible) {
      for (const id of ['message', 'summary', 'title', 'meta', 'content', 'review-status']) text(id, '');
      return;
    }
    for (const id of ['incident-new', 'incident-refresh', 'incident-back']) document.getElementById(id).hidden = true;
    document.getElementById('incident-title').textContent = 'Evidencias y revisión operativa';
    document.getElementById('incident-subtitle').textContent = 'Consulta el respaldo del incidente y sus tareas.';
    const ctx = s.evidence;
    const { run, page, selected } = ctx;
    const busy = s.phase === 'loading-evidence' || this.view.saving || !!ctx.busy;
    const locked = busy || !!ctx.blocked;
    text('summary', [s.item.title, run?.versionTitle, ctx.taskId && run?.tasks.find(task => task.id === ctx.taskId)?.code,
      page && 'Página ' + (ctx.skip / 50 + 1)].filter(Boolean).join(' · '));
    text('message', ctx.busy || s.phase === 'loading-evidence' ? 'Consultando…' : ctx.message || '');
    $('back').disabled = this.view.saving;
    text('back', ctx.runId ? 'Volver a la ejecución' : 'Volver al detalle del incidente');
    $('refresh').disabled = busy;
    $('new').hidden = !page || ['CLOSED', 'DISCARDED'].includes(s.item.status);
    $('new').disabled = locked;
    $('prev').disabled = busy || !page || ctx.skip === 0;
    $('next').disabled = busy || !page || page.nextSkip === null;
    const rows = page?.items.filter(row => !run || row.executionId === run.id && (!ctx.taskId || row.taskId === ctx.taskId)) ?? [];
    if (page && !rows.length) listItem($('list'), 'No hay evidencias para este contexto en la página.');
    for (const row of rows) {
      const task = run?.tasks.find(task => task.id === row.taskId);
      const li = listItem($('list'), evidenceLabel(row), [kinds[row.kind], classes[row.classification], task?.code].filter(Boolean).join(' · '));
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = 'Ver evidencia';
      button.setAttribute('aria-label', 'Ver evidencia · ' + evidenceLabel(row));
      button.disabled = busy;
      button.addEventListener('click', () => {
        if (!this.confirmLeave()) return;
        this.edit(null, true);
        void this.view.controller.selectEvidence(row.id);
      });
      li.append(button);
    }
    $('detail').hidden = !selected;
    if (selected) this.renderDetail(s, selected, locked);
    $('run').hidden = !run;
    if (run) this.renderRun(ctx, busy);
    this.renderForm(locked);
  }

  renderDetail(s, { row, file, events, fileEvents }, locked) {
    const active = row.status === 'ACTIVE';
    const ctx = s.evidence;
    text('title', evidenceLabel(row));
    text('meta', [kinds[row.kind], classes[row.classification], active ? 'Activa' : 'Retirada',
      file && (fileStates[file.state] ?? file.state), file?.originalName, 'Revisión ' + row.revision].filter(Boolean).join(' · '));
    text('content', active ? row.content ?? '' : row.withdrawalReason ?? '');
    const download = $('download');
    download.hidden = locked || !(active && file?.state === 'AVAILABLE');
    if (!download.hidden) download.href = evidencePath(s.item) + '/' + row.id + '/file/download';
    $('withdraw').hidden = !active;
    $('verify').hidden = !active || file?.state !== 'AVAILABLE';
    $('recover').hidden = !active || !file || ['AVAILABLE', 'QUARANTINED'].includes(file.state);
    $('review').hidden = !(active && ctx.history && row.executionId === ctx.run?.id && ctx.run.tasks.some(task => task.id === row.taskId));
    for (const id of ['withdraw', 'verify', 'recover', 'review']) $(id).disabled = locked;
    for (const event of events) {
      listItem($('events'), (event.action === 'REGISTERED' ? 'Registro' : event.action === 'WITHDRAWN' ? 'Retiro' : event.action) + ' · revisión ' + event.revision, event.reason);
    }
    $('file-history').hidden = !file;
    for (const event of fileEvents) {
      listItem($('file-events'), (fileStates[event.state] ?? event.state) + ' · revisión de archivo ' + event.revision, event.reason);
    }
  }

  renderRun(ctx, busy) {
    for (const task of ctx.support.tasks.filter(row => !ctx.taskId || row.taskId === ctx.taskId)) {
      listItem($('support'), task.stepCode, supportLabels[task.supportState] ?? 'Estado de respaldo no disponible');
    }
    text('review-status', !ctx.history ? 'El historial de revisión está disponible para administradores de la organización.'
      : ctx.history.items.length ? '' : 'Todavía no hay revisiones registradas.');
    for (const row of ctx.history?.items ?? []) {
      const task = ctx.run.tasks.find(task => task.id === row.taskId);
      const title = [task.code, row.kind === 'EVIDENCE' ? 'Evidencia de finalización' : 'Alternativa',
        row.accepted ? 'Aceptada' : 'Rechazada', row.isCurrent ? 'Vigente' : 'Histórica', 'revisión ' + row.incidentRevision].join(' · ');
      listItem($('review-history'), title, [row.method, row.assessment, row.alternativeProcedure, row.reason,
        row.selfReview && row.selfReviewJustification].filter(Boolean).join('\n'));
    }
    $('review-more').hidden = !ctx.history?.nextRevision;
    $('review-more').disabled = busy;
  }
}

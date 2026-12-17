import { comparePlaybookContent,renderComparison } from './change-comparison.js';
import {
  checkedText, confirmDraftSave, draftContent, draftDetail, draftPage, draftPath, limits, validateDraftContent
} from './playbook-drafts.js';
import { isUuid } from './home.js';
import { controlFields, controlLimits } from './playbook-controls.js';
import { confirmVersionAction, validateVersionPage, versionActions, versionCommand } from './playbook-versions.js';
import { cloneCommand, confirmClone, validateOrigin } from './playbook-clones.js';
import { scopePath, validateCurrent } from './playbooks.js';
import { appendPlaybookContent } from './playbook-view.js';
import { confirmReview, reviewActions, reviewCommand, validateReviewHistory } from './playbook-reviews.js';

const $ = id => document.getElementById(id);
const rowFields = {
  steps: [
    ['code', 'Código', 'text', 60], ['position', 'Posición', 'number', 10000],
    ['phase', 'Fase', 'text', 60], ['instructions', 'Instrucciones del paso', 'textarea', 8000],
    ['isRequired', 'Paso obligatorio', 'checkbox'],
    ['requiresApproval', 'Requiere aprobación', 'checkbox'],
    ['requiresEvidence', 'Requiere evidencia', 'checkbox']
  ],
  dependencies: [['predecessorCode', 'Código predecesor', 'text', 60], ['successorCode', 'Código sucesor', 'text', 60]],
  requirements: [
    ['capabilityId', 'Capacidad', 'select'], ['stepCode', 'Código de paso (opcional)', 'text', 60],
    ['level', 'Nivel', 'select']
  ]
};
const labels = { steps: 'Paso', dependencies: 'Dependencia', requirements: 'Requisito' };
const states = { DRAFT: 'Borrador', IN_REVIEW: 'En revisión', PUBLISHED: 'Publicado', ARCHIVED: 'Archivado' };

export class PlaybookDraftView {
  constructor(api, { expired, changed, canSave }) {
    Object.assign(this, { api, expired, changed, canSave, generation: 0 });
    this.form = $('draft-form');
    const toolbar=document.createElement('div');toolbar.className='ux-editor-toolbar';
    const saveHelp=document.createElement('span');saveHelp.textContent='Los cambios se conservan solo al guardar el borrador.';
    toolbar.append(saveHelp,$('draft-save'));this.form.prepend(toolbar);
    this.fields = this.form.elements;
    this.reviewForm = $('draft-review-form');
    this.reviewFields = this.reviewForm.elements;
    this.clear();
    $('draft-new').addEventListener('click', () => void this.open());
    $('draft-refresh').addEventListener('click', () => void this.list(this.skip));
    $('draft-prev').addEventListener('click', () => void this.list(this.skip - 50));
    $('draft-next').addEventListener('click', () => void this.list(this.nextSkip));
    $('draft-discard').addEventListener('click', () => void this.list(this.skip));
    $('draft-reload').addEventListener('click', () => {
      const id = this.base.playbook.id;
      if (this.cloneScope) void this.openCloneSource(id, this.cloneScope);
      else if ($('draft-review').hidden) void this.open(id);
      else void this.openReview(id, this.base.versionId);
    });
    $('draft-review-open').addEventListener('click', () => {
      if (this.leaveConfirmed()) void this.openReview(this.base?.playbook.id);
    });
    $('draft-review-edit').addEventListener('click', () => {
      if (this.leaveConfirmed()) void this.open(this.base?.playbook.id);
    });
    $('draft-origin-load').addEventListener('click', () => void this.loadOrigin());
    $('draft-versions-load').addEventListener('click', () => void this.loadVersions());
    $('draft-review-history-load').addEventListener('click', () => void this.loadReviewHistory());
    this.reviewForm.addEventListener('input', () => {
      this.dirty = true;
      this.syncReviewDecision();
    });
    this.reviewForm.addEventListener('submit', event => {
      event.preventDefault();
      void this.saveReview();
    });
    for (const kind of Object.keys(limits)) {
      $('draft-add-' + kind).addEventListener('click', () => {
        const rows = $('draft-' + kind);
        if (rows.children.length >= limits[kind]) return;
        const row = this.addRow(kind);
        this.dirty = true;
        row.querySelector('input,select,textarea').focus();
      });
    }
    this.form.addEventListener('input', () => { this.dirty = true; });
    this.form.addEventListener('submit', event => {
      event.preventDefault();
      void this.save();
    });
  }

  leaveConfirmed() {
    return !this.saving && (!this.dirty || window.confirm('Se descartarán los cambios sin guardar del borrador. ¿Quieres continuar?'));
  }

  resetEditor() {
    this.resetReview();
    this.base = null;
    this.dirty = false;
    this.frozen = false;
    this.form.reset();
    this.fields.editor.disabled = false;
    $('draft-save').disabled = false;
    $('draft-discard').disabled = false;
    this.fields.categoryId.replaceChildren();
    this.capabilities = [];
    for (const kind of Object.keys(limits)) $('draft-' + kind).replaceChildren();
    this.form.hidden = true;
    $('draft-editor-title').textContent = 'Versión del playbook';
    $('draft-revision').textContent = '';
    $('draft-editor').hidden = true;
    $('draft-reload').hidden = true;
  }

  clear() {
    this.generation++;
    this.organization = '';
    this.skip = 0;
    this.nextSkip = null;
    this.saving = false;
    this.resetEditor();
    this.renderList(null);
    this.status('');
    this.changed();
  }

  status(message) {
    const reviewing = !$('draft-review').hidden;
    $('draft-status').textContent = this.form.hidden && !reviewing ? message : '';
    $('draft-form-status').textContent = this.form.hidden ? '' : message;
    $('draft-review-status').textContent = reviewing ? message : '';
  }

  renderList(page) {
    $('draft-list').hidden = !page;
    $('draft-refresh').hidden = false;
    $('draft-new').hidden = !page;
    $('draft-prev').disabled = !page || this.skip === 0;
    $('draft-next').disabled = !page || page.nextSkip === null;
    $('draft-rows').replaceChildren();
    if (!page) return;
    for (const item of page.items) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'incident-link';
      button.textContent = item.title;
      button.addEventListener('click', () => void this.open(item.id));
      row.append(button);
      $('draft-rows').append(row);
    }
  }

  readFailure(error) {
    if (error?.status === 401) return this.expired();
    if (error?.status === 403) {
      this.resetEditor();
      this.renderList(null);
      this.status('Se requiere el rol ORG_ADMIN de la organización activa.');
      return;
    }
    this.status('No se pudo completar la consulta. Actualiza el listado para reintentar.');
  }

  async list(skip = 0) {
    if (!this.organization || this.saving) return;
    const organization = this.organization;
    const generation = ++this.generation;
    this.skip = skip;
    this.resetEditor();
    this.renderList(null);
    this.status('Consultando playbooks de este catálogo…');
    try {
      const page = draftPage(await this.api.request(`${draftPath(organization)}?skip=${skip}&limit=50`), organization, skip);
      if (generation !== this.generation) return;
      this.nextSkip = page.nextSkip;
      this.renderList(page);
      this.status(page.items.length ? `Página ${Math.floor(skip / 50) + 1} · ${page.items.length} playbooks` : 'No hay playbooks de este catálogo en esta página.');
    } catch (error) {
      if (generation === this.generation) this.readFailure(error);
    }
  }

  async loadCatalog(read, generation) {
    const entries = new Map();
    let skip = 0;
    while (skip !== null && generation === this.generation) {
      const page = await read(skip);
      for (const item of page.items) entries.set(item.id, item);
      skip = page.nextSkip;
    }
    return [...entries.values()];
  }

  async readCapabilities(skip) {
    const page = await this.api.request(`/api/catalogs/capabilities?skip=${skip}&limit=100`);
    if (!Array.isArray(page?.items) || page.items.length > 100 ||
        !page.items.every(item => isUuid(item?.id) && typeof item.name === 'string' && item.isActive === true) ||
        !(page.nextSkip === null || (page.nextSkip === skip + 100 && page.nextSkip <= 1000000))) {
      throw new Error('Respuesta de capacidades inválida.');
    }
    return page;
  }

  async open(id) {
    if (!this.organization || this.saving) return;
    const organization = this.organization;
    const generation = ++this.generation;
    this.resetEditor();
    this.renderList(null);
    this.status('Preparando el editor…');
    try {
      const base = id ? draftDetail(await this.api.request(`${draftPath(organization)}/${id}`), organization, id) : null;
      if (generation !== this.generation) return;
      $('draft-editor').hidden = false;
      if (base && base.status !== 'DRAFT') {
        this.showReview(base);
        return;
      }
      const [categories, capabilities] = await Promise.all([
        this.loadCatalog(skip => this.api.categories(skip), generation),
        this.loadCatalog(skip => this.readCapabilities(skip), generation)
      ]);
      if (generation !== this.generation) return;
      this.base = base;
      this.capabilities = capabilities;
      const content = base ? draftContent(base) : null;
      this.setOptions(this.fields.categoryId, categories, content?.categoryId, 'Selecciona una categoría');
      if (content) {
        for (const name of ['title', 'objective', 'instructions']) this.fields[name].value = content[name];
        for (const kind of Object.keys(limits)) {
          for (const row of content[kind]) this.addRow(kind, row);
        }
      }
      this.form.hidden = false;
      $('draft-refresh').hidden = true;
      this.updateBase();
      this.status('');
      this.fields.title.focus();
    } catch (error) {
      if (generation === this.generation) this.readFailure(error);
    }
  }

  setOptions(select, items, selected, placeholder) {
    select.replaceChildren(new Option(placeholder, ''), ...items.map(item => new Option(item.name, item.id)));
    if (selected && !items.some(item => item.id === selected)) {
      select.add(new Option(`Referencia existente · ${selected}`, selected));
    }
    select.value = selected ?? '';
  }

  addRow(kind, values = {}) {
    const group = document.createElement('fieldset');
    group.className = 'draft-row draft-row-' + kind;
    const legend = document.createElement('legend');
    legend.textContent = labels[kind];
    group.append(legend);
    // Presentación: campos cortos en una cuadrícula, casillas como opciones y acciones al pie (quitar separado).
    const grid = document.createElement('div');
    grid.className = 'draft-row-grid';
    const flags = document.createElement('div');
    flags.className = 'draft-flags';
    for (const [name, title, type, max] of rowFields[kind]) {
      const label = document.createElement('label');
      label.className = type === 'checkbox' ? 'draft-checkbox' : 'field';
      if (name === 'instructions') label.classList.add('draft-span');
      const reference = ['predecessorCode','successorCode','stepCode'].includes(name);
      const input = document.createElement(reference ? 'select' : ['textarea', 'select'].includes(type) ? type : 'input');
      input.dataset.field = name;
      if (input.tagName === 'INPUT') input.type = type;
      if (type === 'number') { input.min = '1'; input.max = max; }
      if (type === 'text' || type === 'textarea') input.maxLength = max;
      if (type === 'textarea') input.rows = 3;
      if (reference) { input.add(new Option(values[name] || 'Selecciona un paso', values[name] || '')); input.value = values[name] ?? ''; }
      else if (name === 'capabilityId') {
        this.setOptions(input, this.capabilities, values[name], 'Selecciona una capacidad');
      } else if (name === 'level') {
        input.replaceChildren(new Option('Obligatoria', 'Required'), new Option('Recomendada', 'Recommended'));
        input.value = values[name] ?? 'Required';
      } else if (type === 'checkbox') {
        input.checked = values[name] ?? false;
      } else {
        input.value = values[name] ?? '';
      }
      if (type === 'checkbox') { label.append(input, document.createTextNode(title)); flags.append(label); }
      else {
        label.append(document.createTextNode(title), input); grid.append(label);
        if (name === 'predecessorCode') { const arrow = document.createElement('span'); arrow.className = 'draft-arrow'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '→'; grid.append(arrow); }
      }
    }
    const actions = document.createElement('div');
    actions.className = 'draft-row-actions';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'secondary ux-danger draft-remove';
    remove.textContent = `Quitar ${labels[kind].toLowerCase()}`;
    remove.addEventListener('click', () => {
      group.remove();
      this.refreshStepReferences();
      this.dirty = true;
      $('draft-add-' + kind).focus();
    });
    actions.append(remove);
    group.append(grid);
    if (flags.children.length) group.append(flags);
    if (kind === 'steps') group.append(this.stepControls(values.controls));
    group.append(actions);
    $('draft-' + kind).append(group);
    if (kind === 'steps') {
      const details = document.createElement('details'); details.className = 'ux-step-card'; details.open = !values.code || $('draft-steps').children.length === 1;
      const summary = document.createElement('summary');
      const number = document.createElement('span'); number.className = 'draft-step-number';
      const code = document.createElement('strong'); code.className = 'draft-step-code';
      const phase = document.createElement('span'); phase.className = 'draft-step-phase';
      const marks = document.createElement('span'); marks.className = 'draft-step-marks';
      summary.append(number, code, phase, marks);
      const updateSummary = () => {
        number.textContent = group.querySelector('[data-field=position]').value || '?';
        code.textContent = group.querySelector('[data-field=code]').value || 'Nuevo paso';
        phase.textContent = group.querySelector('[data-field=phase]').value;
        marks.textContent = [['isRequired', 'Obligatorio'], ['requiresApproval', 'Aprobación'], ['requiresEvidence', 'Evidencia']]
          .filter(([field]) => group.querySelector(`[data-field=${field}]`).checked).map(([, text]) => text).join(' · ');
        const controls = group.querySelectorAll('.draft-control').length;
        if (controls) marks.textContent += (marks.textContent ? ' · ' : '') + (controls === 1 ? '1 control' : controls + ' controles');
        group.querySelector('.draft-controls-missing').hidden = controls > 0 || !group.querySelector('[data-field=requiresApproval]').checked;
        this.refreshStepReferences();
      };
      for (const node of [...group.children]) if (node !== legend) details.append(node);
      details.prepend(summary); group.append(details); legend.hidden = true;
      const moves = document.createElement('div'); moves.className = 'draft-moves';
      for (const direction of [-1,1]) {
        const move = document.createElement('button'); move.type = 'button'; move.className = 'secondary'; move.textContent = direction < 0 ? 'Subir paso' : 'Bajar paso';
        move.addEventListener('click', () => {
          const other = direction < 0 ? group.previousElementSibling : group.nextElementSibling;
          if (!other) return;
          const a=group.querySelector('[data-field=position]'),b=other.querySelector('[data-field=position]');[a.value,b.value]=[b.value,a.value];
          if(direction<0)group.parentElement.insertBefore(group,other);else group.parentElement.insertBefore(other,group);
          for(const row of $('draft-steps').children){row.dispatchEvent(new Event('ux-step-update'));}
          this.dirty=true;move.focus();
        });
        moves.append(move);
      }
      actions.prepend(moves);
      group.addEventListener('input',updateSummary);group.addEventListener('change',updateSummary);group.addEventListener('ux-step-update',updateSummary);updateSummary();
    }
    this.refreshStepReferences();
    return group;
  }

  stepControls(values = []) {
    const box = document.createElement('div');
    box.className = 'draft-controls';
    const title = document.createElement('h5');
    title.textContent = 'Controles obligatorios';
    const help = document.createElement('p');
    help.textContent = `Hasta ${controlLimits.controls}. La IA local debe incluirlos al adaptar este paso; si omite alguno, su respuesta se corrige o se descarta.`;
    const missing = document.createElement('p');
    missing.className = 'draft-controls-missing';
    missing.textContent = 'Este paso requiere aprobación: agrega al menos un control antes de enviarlo a revisión.';
    const rows = document.createElement('div');
    rows.className = 'draft-control-rows';
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'secondary draft-add-control';
    add.textContent = 'Agregar control';
    const changed = () => {
      add.disabled = rows.children.length >= controlLimits.controls;
      [...rows.children].forEach((row, index) => { row.querySelector('legend').textContent = 'Control ' + (index + 1); });
      box.closest('.draft-row')?.dispatchEvent(new Event('ux-step-update'));
    };
    const append = (control = {}) => {
      const row = document.createElement('fieldset');
      row.className = 'draft-control';
      row.append(document.createElement('legend'));
      for (const [name, text, max, hint] of controlFields) {
        const label = document.createElement('label');
        label.className = 'field';
        const input = document.createElement('input');
        input.type = 'text';
        input.maxLength = max;
        input.dataset.controlField = name;
        input.value = name === 'terms' ? (control.terms ?? []).join(', ') : control[name] ?? '';
        const note = document.createElement('small');
        note.textContent = hint;
        label.append(document.createTextNode(text), input, note);
        row.append(label);
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary ux-danger draft-remove-control';
      remove.textContent = 'Quitar control';
      remove.addEventListener('click', () => { row.remove(); this.dirty = true; changed(); add.focus(); });
      row.append(remove);
      rows.append(row);
      return row;
    };
    for (const control of values) append(control);
    add.addEventListener('click', () => {
      if (rows.children.length >= controlLimits.controls) return;
      const row = append();
      this.dirty = true;
      changed();
      row.querySelector('input').focus();
    });
    box.append(title, help, missing, rows, add);
    changed();
    return box;
  }

  refreshStepReferences() {
    for(const kind of Object.keys(labels)){const count=$('draft-count-'+kind),total=$('draft-'+kind)?.children.length??0;if(count)count.textContent=total?'('+total+')':'';}
    const codes=[...$('draft-steps').children].map(row=>row.querySelector('[data-field=code]')?.value.trim()).filter(Boolean);
    for(const select of $('draft-form').querySelectorAll('select[data-field=predecessorCode],select[data-field=successorCode],select[data-field=stepCode]')){
      const previous=select.value;const optional=select.dataset.field==='stepCode';
      select.replaceChildren(new Option(optional?'Todo el playbook':'Selecciona un paso',''),...codes.map(code=>new Option(code,code)));
      if(previous&&!codes.includes(previous))select.add(new Option('Referencia por revisar · '+previous,previous));
      select.value=previous;
    }
  }

  presentValidation(error) {
    const group=error.section?$('draft-'+error.section)?.children[error.rowIndex]:this.fields[error.field]?.parentElement;
    if(!group)return;
    const panel=group.querySelector('details');if(panel)panel.open=true;
    const message=document.createElement('p');message.className='field-error ux-row-error';message.id='ux-draft-validation-'+this.form.querySelectorAll('.ux-row-error').length;message.setAttribute('role','alert');message.textContent=error.message;
    const control=error.control===undefined?null:group.querySelectorAll('.draft-control')[error.control];
    (control??group).append(message);const input=control?control.querySelector('[data-control-field="'+error.field+'"]'):error.section?group.querySelector('[data-field="'+error.field+'"]'):this.fields[error.field];
    if(input){input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',message.id);input.focus();}
  }
  clearValidation() {
    this.form.querySelectorAll('.ux-row-error').forEach(node=>node.remove());
    this.form.querySelectorAll('[aria-invalid=true]').forEach(input=>{input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');});
  }
  collect() {
    this.clearValidation();
    const content = {};
    for (const name of ['title', 'categoryId', 'objective', 'instructions']) content[name] = this.fields[name].value;
    for (const kind of Object.keys(limits)) {
      content[kind] = Array.from($('draft-' + kind).children, row => Object.fromEntries(
        Array.from(row.querySelectorAll('[data-field]'), input => {
          const key = input.dataset.field;
          let value = input.value;
          if (input.type === 'checkbox') value = input.checked;
          else if (input.type === 'number') value = input.valueAsNumber;
          else if (['code', 'predecessorCode', 'successorCode', 'stepCode'].includes(key)) value = value.trim();
          if (key === 'stepCode' && !value) value = null;
          return [key, value];
        })
      ));
    }
    content.steps.forEach((step, index) => {
      step.controls = Array.from($('draft-steps').children[index].querySelectorAll('.draft-control'), row => {
        const control = Object.fromEntries(Array.from(row.querySelectorAll('[data-control-field]'), input => [input.dataset.controlField, input.value]));
        return { ...control, terms: control.terms.split(',') };
      });
    });
    return validateDraftContent(content);
  }

  updateBase() {
    $('draft-editor-title').textContent = (this.base ? 'Editar borrador ' : 'Nuevo borrador ') + (this.organization === 'platform' ? 'público' : 'privado');
    $('draft-revision').textContent = this.base
      ? `Versión ${this.base.versionNumber} · Revisión ${this.base.playbook.revision}` : '';
    $('draft-reason-field').hidden = !this.base;
    $('draft-review-open').hidden = !this.base;
    this.fields.reason.value = '';
  }

  resetReview() {
    this.cloneScope = null;
    $('draft-clone-destination').hidden = true;
    $('draft-origin-load').hidden = true;
    $('draft-origin-load').disabled = false;
    $('draft-origin-details').replaceChildren();
    $('draft-origin-status').textContent = '';
    this.reviewForm.reset();
    this.reviewFields.reviewFields.disabled = false;
    this.versionsLoading = false;
    this.versionsComplete = false;
    this.versionsCursor = 0;
    $('draft-versions-list').replaceChildren();
    $('draft-versions-status').textContent = '';
    $('draft-versions-load').textContent = 'Consultar versiones';
    $('draft-versions-load').disabled = false;
    this.historyLoading = false;
    this.historyCursor = 0;
    this.historyComplete = false;
    $('draft-review').hidden = true;
    $('draft-review-form').hidden = true;
    $('draft-review-open').hidden = true;
    $('draft-review-preview').replaceChildren();
    $('draft-review-history').replaceChildren();
    $('draft-review-history-status').textContent = '';
    $('draft-review-status').textContent = '';
    $('draft-review-history-load').textContent = 'Consultar historial de revisión';
    $('draft-review-history-load').disabled = false;
    $('draft-review-submit').disabled = false;
  }

  async openReview(id, versionId) {
    if (!id || !this.organization || this.saving) return;
    const organization = this.organization;
    const generation = ++this.generation;
    this.resetEditor();
    this.renderList(null);
    this.status('Consultando la versión guardada…');
    try {
      const root = draftPath(organization) + '/' + id;
      const [latestData, selectedData] = await Promise.all([
        this.api.request(root),
        versionId ? this.api.request(root + '/versions/' + versionId) : null
      ]);
      if (generation !== this.generation) return;
      const latest = draftDetail(latestData, organization, id);
      const snapshot = versionId ? draftDetail(selectedData, organization, id) : latest;
      if ((versionId && snapshot.versionId !== versionId) || snapshot.playbook.revision !== latest.playbook.revision ||
          snapshot.versionNumber > latest.versionNumber) {
        this.status('El playbook cambió durante la consulta. Vuelve a abrir la versión.');
        return;
      }
      this.showReview(snapshot, '', latest);
    } catch (error) {
      if (generation === this.generation) this.readFailure(error);
    }
  }

  async loadVersions() {
    if (!this.base || this.saving || this.historyLoading || this.versionsLoading || this.versionsComplete) return;
    const snapshot = this.base;
    const generation = this.generation;
    const button = $('draft-versions-load');
    const status = $('draft-versions-status');
    this.versionsLoading = true;
    button.disabled = true;
    $('draft-review-submit').disabled = true;
    status.textContent = 'Consultando versiones…';
    try {
      const root = draftPath(this.organization) + '/' + snapshot.playbook.id;
      const page = validateVersionPage(
        await this.api.request(root + '/versions?afterNumber=' + this.versionsCursor + '&limit=50'),
        this.versionsCursor, this.latestVersion.versionNumber
      );
      if (generation !== this.generation || this.base !== snapshot) return;
      for (const version of page) {
        const row = document.createElement('li');
        const select = document.createElement('button');
        select.type = 'button';
        select.className = 'secondary';
        const current = version.id === snapshot.playbook.currentPublishedVersionId ? ' · Vigente' : '';
        select.textContent = 'Versión ' + version.versionNumber + ' · ' + states[version.status] + current;
        select.disabled = version.id === snapshot.versionId;
        select.addEventListener('click', () => {
          if (this.leaveConfirmed()) void this.openReview(snapshot.playbook.id, version.id);
        });
        row.append(select);
        if(version.id!==snapshot.versionId){
          const compare=document.createElement('button');compare.type='button';compare.className='secondary';compare.textContent='Comparar con versión consultada';
          compare.addEventListener('click',async()=>{
            if(this.saving)return;compare.disabled=true;
            try{
              const other=draftDetail(await this.api.request(root+'/versions/'+version.id),this.organization,snapshot.playbook.id);
              if(generation!==this.generation||this.base!==snapshot)return;
              if(other.versionId!==version.id||other.playbook.revision!==snapshot.playbook.revision)throw new Error('Versiones desactualizadas.');
              const before={...draftContent(snapshot),title:snapshot.title??snapshot.playbook.title};const after={...draftContent(other),title:other.title??other.playbook.title};
              row.querySelectorAll('details').forEach(d=>d.remove());renderComparison(row,comparePlaybookContent(before,after),snapshot.versionNumber,other.versionNumber);
            }catch{if(generation===this.generation){const p=document.createElement('p');p.setAttribute('role','alert');p.textContent='No se pudo confirmar la comparación. Actualiza las versiones.';row.append(p);}}
            finally{compare.disabled=false;}
          });row.append(compare);
        }
        $('draft-versions-list').append(row);
      }
      if (page.length) this.versionsCursor = page.at(-1).versionNumber;
      this.versionsComplete = page.length < 50 || this.versionsCursor === this.latestVersion.versionNumber;
      button.textContent = this.versionsComplete ? 'Versiones consultadas' : 'Cargar más versiones';
      status.textContent = 'Selecciona una versión para consultar su contenido.';
    } catch (error) {
      if (generation !== this.generation || this.base !== snapshot) return;
      if ([401, 403].includes(error?.status)) this.readFailure(error);
      else status.textContent = 'Vuelve a abrir el playbook para consultar sus versiones.';
    } finally {
      if (generation === this.generation && this.base === snapshot) {
        this.versionsLoading = false;
        button.disabled = this.versionsComplete;
        $('draft-review-submit').disabled = this.frozen;
      }
    }
  }

  async openCloneSource(id, scope) {
    if (!isUuid(id) || !this.organization || this.saving) return;
    const organization = this.organization;
    const generation = ++this.generation;
    this.resetEditor();
    this.renderList(null);
    this.status('Comprobando acceso y publicación de origen…');
    try {
      const destination = draftPath(organization);
      draftPage(await this.api.request(destination + '?skip=0&limit=50'), organization, 0);
      if (generation !== this.generation) return;
      const root = scopePath(organization, scope).replace(/\/published$/, '');
      const snapshot = validateCurrent(await this.api.request(root + '/' + id + '/current'), organization, scope, id);
      if (generation === this.generation) this.showReview(snapshot, '', snapshot, scope);
    } catch (error) {
      if (generation !== this.generation) return;
      if (error?.status === 404) this.status('La publicación de origen ya no está disponible.');
      else this.readFailure(error);
    }
  }

  async loadOrigin() {
    const snapshot = this.base;
    if (!isUuid(snapshot?.playbook.sourceVersionId) || this.saving || this.cloneScope) return;
    const generation = this.generation;
    const button = $('draft-origin-load');
    const status = $('draft-origin-status');
    button.disabled = true;
    status.textContent = 'Consultando procedencia…';
    try {
      const path = draftPath(this.organization) + '/' + snapshot.playbook.id + '/origin';
      const origin = validateOrigin(await this.api.request(path), snapshot.playbook);
      if (generation !== this.generation || this.base !== snapshot) return;
      const details = $('draft-origin-details');
      details.replaceChildren();
      for (const [label, value] of [
        ['Playbook de origen', origin.sourcePlaybookId],
        ['Versión de origen', origin.sourceVersionId],
        ['Revisión del origen', origin.sourceRevision],
        ['Motivo de creación', origin.reason]
      ]) {
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label;
        description.textContent = value;
        details.append(term, description);
      }
      status.textContent = '';
    } catch {
      if (generation === this.generation && this.base === snapshot) {
        status.textContent = 'No se pudo consultar la procedencia.';
        button.disabled = false;
      }
    }
  }

  showReview(snapshot, message = '', latest = snapshot, cloneScope = null) {
    this.resetReview();
    this.base = snapshot;
    this.latestVersion = latest;
    this.cloneScope = cloneScope;
    $('draft-clone-destination').hidden = !cloneScope;
    $('draft-versions-load').hidden = Boolean(cloneScope);
    $('draft-review-history-load').hidden = Boolean(cloneScope);
    $('draft-origin-load').hidden = Boolean(cloneScope) || !isUuid(snapshot.playbook.sourceVersionId);
    this.dirty = false;
    this.frozen = false;
    const pending = snapshot.status === 'IN_REVIEW';
    const draft = snapshot.status === 'DRAFT';
    $('draft-editor').hidden = false;
    $('draft-refresh').hidden = true;
    $('draft-reload').hidden = true;
    $('draft-editor-title').textContent = snapshot.playbook.title;
    $('draft-revision').textContent = `Versión ${snapshot.versionNumber} · Revisión ${snapshot.playbook.revision} · ${states[snapshot.status]}`;
    const preview = $('draft-review-preview');
    if (pending) {
      const request = document.createElement('p');
      request.textContent = `Solicitud de revisión: ${snapshot.reviewRequestId}`;
      preview.append(request);
    }
    if (snapshot.sourceVersionId || snapshot.playbook.currentPublishedVersionId === snapshot.versionId) {
      const info = document.createElement('p');
      const source = snapshot.sourceVersionId ? 'Versión de origen: ' + snapshot.sourceVersionId : '';
      info.textContent = [snapshot.playbook.currentPublishedVersionId === snapshot.versionId ? 'Versión vigente' : '', source]
        .filter(Boolean).join(' · ');
      preview.append(info);
    }
    appendPlaybookContent(preview, snapshot, { capabilityNames: this.capabilities?.length ? new Map(this.capabilities.map(item => [item.id.toLowerCase(), item.name])) : null });
    $('draft-review').hidden = false;
    $('draft-review-edit').hidden = !draft;
    const actions = cloneScope ? [] : versionActions(snapshot, latest);
    const labels = { create: 'Crear borrador desde esta versión', withdraw: 'Retirar esta versión' };
    this.reviewFields.versionAction.replaceChildren(new Option('Selecciona una acción', ''));
    for (const action of actions) this.reviewFields.versionAction.add(new Option(labels[action], action));
    $('draft-version-action-field').hidden = !actions.length;
    $('draft-review-form').hidden = !(cloneScope || draft || pending || actions.length);
    $('draft-review-action').textContent = cloneScope ? 'Clonar versión publicada' :
      pending ? 'Resolver solicitud de revisión' : draft ? 'Solicitar revisión' : 'Administrar versión';
    $('draft-review-reason-label').textContent = cloneScope ? 'Motivo de la clonación' :
      actions.length ? 'Motivo de la acción' : 'Motivo de revisión';
    $('draft-review-decision-field').hidden = !pending;
    this.syncReviewDecision();
    this.status(message);
  }

  syncReviewDecision() {
    const publishing = this.base?.status === 'IN_REVIEW' && this.reviewFields.decision.value === 'publish';
    $('draft-review-relationship').hidden = !publishing;
    $('draft-review-justification').hidden = !publishing || this.reviewFields.relationship.value !== 'self';
    const action = this.reviewFields.versionAction.value;
    const withdrawing = action === 'withdraw';
    const effect = $('draft-withdraw-effect');
    effect.hidden = !withdrawing;
    effect.textContent = withdrawing && this.base.playbook.currentPublishedVersionId === this.base.versionId
      ? 'Esta es la versión vigente. Al retirarla, el playbook saldrá del catálogo hasta que se publique otra versión.'
      : 'La versión quedará archivada y su contenido seguirá disponible en el historial.';
    if (this.cloneScope) {
      $('draft-review-submit').textContent = 'Crear clon privado';
      return;
    }
    $('draft-review-submit').textContent = {
      IN_REVIEW: 'Registrar decisión',
      DRAFT: 'Enviar a revisión'
    }[this.base?.status] ?? (withdrawing ? 'Confirmar retiro' : action === 'create' ? 'Crear borrador' : 'Registrar acción');
  }

  async loadReviewHistory() {
    if (!this.base || this.saving || this.versionsLoading || this.historyLoading || this.historyComplete) return;
    const snapshot = this.base;
    const generation = this.generation;
    const cursor = this.historyCursor;
    const button = $('draft-review-history-load');
    const status = $('draft-review-history-status');
    button.disabled = true;
    this.historyLoading = true;
    $('draft-review-submit').disabled = true;
    status.textContent = 'Consultando historial…';
    try {
      const path = `${draftPath(this.organization)}/${snapshot.playbook.id}/reviews?afterRevision=${cursor}&limit=50`;
      const items = validateReviewHistory(await this.api.request(path), cursor, snapshot.playbook.revision);
      if (generation !== this.generation || this.base !== snapshot) return;
      for (const item of items) {
        const row = document.createElement('li');
        row.textContent = [
          `Revisión ${item.revision} · ${reviewActions[item.action]} · ${new Date(item.occurredAt).toLocaleString('es-CL')}`,
          `Versión ${item.versionId} · Autor ${item.actorUserId}`,
          item.requestId && `Solicitud ${item.requestId}`,
          item.reason,
          item.selfApproval && `Autoaprobación · ${item.selfApprovalJustification}`
        ].filter(Boolean).join(' — ');
        $('draft-review-history').append(row);
      }
      if (items.length) this.historyCursor = items.at(-1).revision;
      this.historyComplete = items.length < 50 || this.historyCursor === snapshot.playbook.revision;
      button.textContent = this.historyComplete ? 'Historial consultado' : 'Cargar más historial';
      status.textContent = this.historyCursor ? 'Historial del playbook hasta la revisión consultada.' : 'Aún no hay eventos de revisión.';
    } catch (error) {
      if (generation !== this.generation || this.base !== snapshot) return;
      if ([401, 403].includes(error?.status)) this.readFailure(error);
      else status.textContent = 'No se pudo consultar el historial. Si cambió la revisión, vuelve a abrir la versión.';
    } finally {
      if (generation === this.generation && this.base === snapshot) {
        this.historyLoading = false;
        button.disabled = this.historyComplete;
        $('draft-review-submit').disabled = this.frozen;
      }
    }
  }

  async saveReview() {
    if (!this.base || this.saving || this.frozen || this.versionsLoading || this.historyLoading || this.reviewForm.hidden || !this.canSave()) return;
    const snapshot = this.base;
    const generation = this.generation;
    const cloning = Boolean(this.cloneScope);
    let command;
    try {
      const fields = Object.fromEntries(new FormData(this.reviewForm));
      if (cloning) command = cloneCommand(snapshot, this.organization, fields.reason);
      else if (['DRAFT', 'IN_REVIEW'].includes(snapshot.status)) command = reviewCommand(snapshot, fields);
      else command = versionCommand(snapshot, this.latestVersion, fields.versionAction, fields.reason);
    } catch (error) {
      this.status(error.message);
      return;
    }
    this.saving = true;
    this.reviewFields.reviewFields.disabled = true;
    $('draft-discard').disabled = true;
    $('draft-review-history-load').disabled = true;
    $('draft-review-edit').disabled = true;
    this.changed();
    this.status('Registrando acción de revisión…');
    try {
      const item = await this.api.jsonCommand(command.path, cloning ? 'POST' : command.method, command.body, () => generation === this.generation);
      if (generation !== this.generation) return;
      if (cloning) {
        this.showReview(confirmClone(item, this.organization, snapshot), 'Clon privado creado como borrador.');
        return;
      }
      const confirmed = command.action ? confirmVersionAction(item, snapshot, command) : confirmReview(item, snapshot, command);
      const messages = {
        IN_REVIEW: 'Solicitud de revisión registrada.', PUBLISHED: 'Versión publicada.',
        DRAFT: 'Versión devuelta a borrador.', ARCHIVED: 'Versión retirada.'
      };
      const latest = confirmed.versionNumber >= this.latestVersion.versionNumber ? confirmed : this.latestVersion;
      this.showReview(confirmed, command.action === 'create' ? 'Nuevo borrador creado.' : messages[confirmed.status], latest);
    } catch (error) {
      if (generation !== this.generation) return;
      if ([401, 403].includes(error?.status)) this.readFailure(error);
      else if (error?.code === 'playbook_approval_step_requires_control') this.status(error.message);
      else if (error?.status === 400) this.status(cloning
        ? 'La API rechazó la clonación. Revisa el motivo y los datos de la publicación.'
        : 'La API rechazó la solicitud. Revisa los datos y la relación con quien solicitó la revisión.');
      else {
        this.frozen = true;
        this.dirty = true;
        const rejected = [404, 409].includes(error?.status);
        $('draft-reload').hidden = cloning && !rejected;
        if (cloning) {
          this.status(rejected
            ? 'El origen cambió o dejó de estar disponible. Recarga la publicación antes de clonar.'
            : 'No se pudo confirmar la clonación. Vuelve al listado de playbooks de este catálogo para comprobar si se creó el borrador.');
          return;
        }
        this.status(rejected
          ? 'La solicitud, revisión o referencias pudieron cambiar. Recarga la versión antes de decidir.'
          : 'El resultado es incierto. Recarga la versión para comprobar su estado antes de continuar.');
      }
    } finally {
      if (generation === this.generation) {
        this.saving = false;
        this.reviewFields.reviewFields.disabled = false;
        $('draft-discard').disabled = false;
        $('draft-review-submit').disabled = this.frozen;
        $('draft-review-edit').disabled = false;
        $('draft-review-history-load').disabled = this.historyComplete;
        this.changed();
      }
    }
  }


  async save() {
    if (this.saving || this.frozen || !this.organization || this.form.hidden || !this.canSave()) return;
    const organization = this.organization;
    const base = this.base;
    const generation = this.generation;
    let body;
    try {
      body = { content: this.collect() };
      if (base) {
        body.expectedRevision = base.playbook.revision;
        if (body.expectedRevision >= Number.MAX_SAFE_INTEGER) throw new Error('La revisión está fuera del rango editable.');
        body.reason = checkedText(this.fields.reason.value, 'El motivo', 2000);
      }
      if (new TextEncoder().encode(JSON.stringify(body)).length > 1048576) {
        throw new Error('El borrador supera el límite de 1 MiB. Reduce el tamaño del contenido.');
      }
    } catch (error) {
      this.status(error.message);
      this.presentValidation(error);
      return;
    }
    const path = draftPath(organization) + (base ? `/${base.playbook.id}/draft` : '');
    this.saving = true;
    this.fields.editor.disabled = true;
    $('draft-save').disabled = true;
    $('draft-discard').disabled = true;
    this.changed();
    this.status('Guardando borrador…');
    try {
      const response = await this.api.jsonCommand(path, base ? 'PUT' : 'POST', body, () => generation === this.generation);
      if (generation !== this.generation) return;
      this.base = confirmDraftSave(response, organization, base, body.content);
      this.dirty = false;
      this.updateBase();
      this.status(`Borrador guardado · Revisión ${this.base.playbook.revision}.`);
    } catch (error) {
      if (generation !== this.generation) return;
      if ([401, 403].includes(error?.status)) {
        this.readFailure(error);
      } else if ([400, 413, 422, 429].includes(error?.status)) {
        this.status(error.code === 'invalid_playbook_step_control' ? error.message : 'El servidor rechazó el guardado. Revisa los campos indicados antes de volver a enviar.');
        this.clearValidation();for(const issue of [...(error.validation??[])].reverse())this.presentValidation(issue);
      } else {
        this.frozen = true;
        this.dirty = true;
        $('draft-reload').hidden = !base;
        this.status(error?.status === 409
          ? 'El servidor detectó un conflicto de revisión, estado o referencias. Conserva tus cambios y recarga antes de guardar.'
          : 'El resultado del guardado es incierto. Revisa el listado o recarga el borrador antes de volver a guardar.');
      }
    } finally {
      if (generation === this.generation) {
        this.saving = false;
        this.fields.editor.disabled = false;
        $('draft-save').disabled = this.frozen;
        $('draft-discard').disabled = false;
        this.changed();
      }
    }
  }
}

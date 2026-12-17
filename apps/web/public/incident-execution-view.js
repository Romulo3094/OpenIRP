import { focusTaskLocation } from './incident-navigation.js';
import { arrowLabel, badge, recommendedTaskId } from './workbench.js';
import { memberRoleLabels } from './ux.js';
import { ExecutionControlsView } from './execution-controls-view.js';
import { canEditExecutionTask, taskTransitions, transitionLabels } from './incident-execution-tasks.js';
import { runLabels, taskLabels } from './incident-executions.js';
import { statusLabels } from './home.js';
import { appendPlaybookContent } from './playbook-view.js';

const $ = id => document.getElementById(id);
const text = (id, value) => { $(id).textContent = value; };
const date = value => new Date(value).toLocaleString('es-CL');

export class IncidentExecutionView {
  constructor(view) {
    this.view = view;
    this.source = null;
    this.taskKey = '';
    this.controls = new ExecutionControlsView(view);
    const controller = view.controller;
    for (const kind of ['finish', 'security', 'history']) {
      $('execution-open-' + kind).addEventListener('click', () => void controller.openExecutionControl(kind));
    }
    $('execution-open-evidence').addEventListener('click', () => void controller.openEvidence(view.state.executionRun.id));
    $('execution-task-evidence-more').addEventListener('click', () => void controller.moreExecutionEvidence());
    $('detail-executions').addEventListener('click', () => void controller.openExecutions());
    $('execution-back').addEventListener('click', () => {
      if (this.confirmLeave()) void controller.open(view.state.item.id);
    });
    $('execution-refresh').addEventListener('click', () => void controller.openExecutions());
    $('execution-choose').addEventListener('click', () => void controller.beginExecutionSelection());
    $('execution-recommend').addEventListener('click', () => void controller.executionRecommendations());
    $('execution-prev').addEventListener('click', () => void controller.executionPageAt(view.state.executionSkip - 50));
    $('execution-next').addEventListener('click', () => void controller.executionPageAt(view.state.executionPage.nextSkip));
    $('execution-scope').addEventListener('change', () => {
      if (this.confirmLeave()) void controller.executionSources($('execution-scope').value, 0);
      else $('execution-scope').value = view.state.executionScope;
    });
    $('execution-source-prev').addEventListener('click', () => {
      if (this.confirmLeave()) void controller.executionSources(view.state.executionScope, view.state.executionSourceSkip - 50);
    });
    $('execution-source-next').addEventListener('click', () => {
      if (this.confirmLeave()) void controller.executionSources(view.state.executionScope, view.state.executionSourcePage.nextSkip);
    });
    $('execution-task-more').addEventListener('click', () => void controller.moreExecutionAssignees());
    $('execution-task-target').addEventListener('change', () => {
      const task = view.state.executionRun?.tasks.find(row => row.id === view.state.executionTask?.id);
      this.updateEvidenceField(task);
    });
    $('execution-task-cancel').addEventListener('click', () => {
      if (view.saving) return;
      if (view.state.conflict || view.state.uncertain) void controller.openExecutions();
      else controller.emit({ executionTask: null, executionMode: null, executionIssue: '' });
    });
    $('execution-task-form').addEventListener('submit', event => {
      event.preventDefault();
      void controller.saveExecutionTask({
        assignee: $('execution-task-assignee').value,
        target: $('execution-task-target').value,
        evidence: $('execution-task-evidence').value,
        reason: $('execution-task-reason').value
      });
    });
    $('execution-start-form').addEventListener('submit', event => {
      event.preventDefault();
      void controller.startExecution($('execution-reason').value);
    });
  }

  confirmLeave() {
    const dirty = this.controls.dirty() || $('execution-reason').value || (this.taskKey &&
      ['execution-task-assignee', 'execution-task-target', 'execution-task-evidence', 'execution-task-reason'].some(id => $(id).value));
    return !this.view.saving && (!dirty ||
      window.confirm('Se descartarán los datos que aún no has guardado. ¿Quieres continuar?'));
  }

  button(label, activate, disabled) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', activate);
    const row = document.createElement('li');
    row.append(button);
    return row;
  }

  render(s) {
    const visible = ['executions', 'saving-executions'].includes(s.phase);
    const loading = s.phase === 'loading-executions';
    const saving = s.phase === 'saving-executions';
    $('incident-executions').hidden = !visible;
    if (visible || loading) {
      $('incident-new').hidden = true;
      $('incident-refresh').hidden = true;
      $('incident-back').hidden = true;
      text('incident-title', 'Ejecuciones de playbooks');
      text('incident-subtitle', 'Consulta ejecuciones e inicia una respuesta guiada.');
    }
    if (loading) {
      $('incident-feedback').hidden = false;
      text('incident-feedback', 'Consultando ejecuciones…');
    }
    const source = visible ? s.executionSource ?? null : null;
    if (this.source !== source) $('execution-reason').value = '';
    this.source = source;
    for (const id of ['execution-rows', 'execution-source-rows', 'execution-recommend-rows', 'execution-preview', 'execution-tasks', 'execution-dependencies']) $(id).replaceChildren();
    if (!visible) {
      this.renderTask({}, false);
      this.controls.render({}, false);
      $('execution-reason').value = '';
      for (const id of ['execution-summary', 'execution-issue', 'execution-source-status', 'execution-run-title', 'execution-run-meta']) text(id, '');
      return;
    }
    const page = s.executionPage;
    const selecting = s.executionMode === 'select';
    const editing = ['task', 'control'].includes(s.executionMode);
    const locked = saving || s.executionLoading || s.conflict || s.uncertain;
    const active = s.executionRun?.status === 'IN_PROGRESS' || page.items.some(row => row.status === 'IN_PROGRESS');
    text('execution-summary', `${s.item.title} · ${statusLabels[s.item.status]} · revisión ${s.item.revision}`);
    text('execution-issue', editing ? '' : saving ? 'Iniciando ejecución…' : s.executionLoading ? 'Consultando…' : s.executionIssue ?? '');
    $('execution-list').hidden = selecting || editing;
    $('execution-back').disabled = saving;
    $('execution-refresh').disabled = saving;
    text('execution-refresh', selecting || editing ? 'Descartar cambios y actualizar' : 'Actualizar ejecuciones');
    $('execution-choose').hidden = selecting || active || s.executionDenied || s.item.status !== 'IN_RESPONSE';
    $('execution-choose').disabled = locked;
    $('execution-prev').disabled = locked || s.executionSkip === 0;
    $('execution-next').disabled = locked || page.nextSkip === null;
    text('execution-list-status', page.items.length ? `Página ${Math.floor(s.executionSkip / 50) + 1}` :
      s.executionRun ? 'Actualiza para incorporar la ejecución consultada al listado.' : 'No hay ejecuciones en esta página.');
    if (!selecting) {
      for (const row of page.items) {
        $('execution-rows').append(this.button(`${row.versionTitle ?? "Ejecución de playbook"} · ${runLabels[row.status]} · ${date(row.createdAt)}`,
          () => void this.view.controller.executionDetail(row.id), locked));
      }
    }
    $('execution-selector').hidden = !selecting;
    $('execution-recommend').disabled = locked;
    const recommendations = s.executionRecommendations;
    text('execution-recommend-status', selecting && recommendations
      ? `${recommendations.items.length} recomendaciones. Primero se ordenan por menos requisitos obligatorios no disponibles y luego desconocidos; el título e identificador resuelven empates.` : '');
    const coverageLabels = { DeclaredAvailable: 'disponible declarado', Unavailable: 'no disponible', Unknown: 'desconocido', InactiveCatalog: 'catálogo inactivo' };
    for (const row of selecting ? recommendations?.items ?? [] : []) {
      const li = this.button(`${row.rank}. ${row.title} · versión ${row.versionNumber}`, () => {
        if (this.confirmLeave()) void this.view.controller.chooseRecommendedSource(row.playbookId);
      }, locked);
      const detail = document.createElement('p');
      detail.textContent = row.requirements.length ? row.requirements.map(req =>
        `${req.code}: ${coverageLabels[req.coverage]} (${req.level === 'Required' ? 'obligatorio' : 'recomendado'}; ${req.stepId === null ? 'general' : 'de un paso'})`).join(' · ')
        : 'Sin requisitos de capacidades declarados en esta versión.';
      li.append(detail);
      $('execution-recommend-rows').append(li);
    }
    $('execution-scope').value = s.executionScope ?? 'private';
    $('execution-scope').disabled = locked;
    $('execution-source-prev').disabled = locked || !s.executionSourceSkip;
    $('execution-source-next').disabled = locked || s.executionSourcePage?.nextSkip == null;
    const choices = s.executionSourcePage?.items.filter(row => row.categoryId === s.item.categoryId) ?? [];
    text('execution-source-status', selecting && s.executionSourcePage && !choices.length
      ? 'Esta página no contiene publicaciones de la categoría del incidente.' : '');
    for (const row of choices) {
      $('execution-source-rows').append(this.button(row.title, () => {
        if (this.confirmLeave()) void this.view.controller.chooseExecutionSource(row.id);
      }, locked));
    }
    $('execution-start-form').hidden = !source;
    $('execution-start').disabled = locked;
    $('execution-reason').readOnly = locked;
    if (source) {
      const heading = document.createElement('h3');
      heading.textContent = `${source.playbook.title} · versión ${source.versionNumber}`;
      $('execution-preview').append(heading);
      appendPlaybookContent($('execution-preview'), source);
    }
    $('execution-run').hidden = !s.executionRun;
    if (s.executionRun) this.renderRun(s.executionRun, s, locked);
    this.renderTask(s, locked);
    this.controls.render(s, locked);
  }

  renderTask(s, locked) {
    const editor = s.executionMode === 'task' ? s.executionTask : null;
    $('execution-task-form').hidden = !editor;
    const key = editor ? editor.id + '/' + editor.mode : '';
    const fresh = this.taskKey !== key;
    if (fresh) {
      $('execution-task-form').reset();
      $('execution-task-assignee').replaceChildren();
      $('execution-task-target').replaceChildren();
    }
    this.taskKey = key;
    if (!editor) {
      for (const id of ['execution-task-title', 'execution-task-note', 'execution-task-issue']) text(id, '');
      return;
    }
    const task = s.executionRun.tasks.find(row => row.id === editor.id);
    const assigning = editor.mode === 'assignment';
    $('execution-assignment-fields').hidden = !assigning;
    $('execution-state-fields').hidden = assigning;
    text('execution-task-title', (assigning ? 'Asignar responsable · ' : 'Cambiar estado · ') + task.code);
    text('execution-task-note', assigning ? 'Solo se muestran miembros activos con permiso de escritura.'
      : 'La persona asignada registra el avance. La API comprueba dependencias, aprobación y evidencia cuando corresponda.');
    if (assigning) {
      const select = $('execution-task-assignee');
      const current = select.value;
      const options = editor.candidates.map(row => new Option(row.email + ' · ' + (memberRoleLabels[row.role] ?? 'Miembro'), row.membershipId));
      if (task.status !== 'IN_PROGRESS') options.unshift(new Option('Sin responsable', 'unassigned'));
      select.replaceChildren(new Option('Selecciona un responsable', ''), ...options);
      select.value = current;
      $('execution-task-more').hidden = editor.nextSkip === null;
    } else if (fresh) {
      $('execution-task-target').replaceChildren(new Option('Selecciona un estado', ''),
        ...taskTransitions[task.status].map(state => new Option(transitionLabels[state], state)));
    }
    if (!assigning) {
      const select = $('execution-task-evidence');
      const current = select.value;
      select.replaceChildren(new Option(task.requiresEvidence ? 'Selecciona una evidencia' : 'Sin evidencia', ''),
        ...editor.evidenceRows.map(row => new Option(row.title, row.id)));
      select.value = editor.evidenceRows.some(row => row.id === current) ? current : '';
      $('execution-task-evidence-more').hidden = editor.evidenceNext === null;
    }
    this.updateEvidenceField(task);
    for (const id of ['execution-task-assignee', 'execution-task-target', 'execution-task-more', 'execution-task-evidence-more', 'execution-task-evidence', 'execution-task-save']) $(id).disabled = locked;
    $('execution-task-reason').readOnly = locked;
    $('execution-task-cancel').disabled = this.view.saving;
    text('execution-task-cancel', s.conflict || s.uncertain ? 'Descartar cambio y actualizar' : 'Descartar cambio de tarea');
    text('execution-task-issue', this.view.saving ? 'Guardando cambio…' : s.executionIssue ?? '');
    if (fresh) $('execution-task-title').focus();
  }

  updateEvidenceField(task) {
    $('execution-task-evidence-field').hidden = $('execution-task-target').value !== 'Completed';
    text('execution-task-evidence-help', task?.requiresEvidence
      ? 'Esta tarea exige una evidencia activa vinculada a ella.'
      : 'Opcional. Puedes vincular una evidencia activa de esta tarea al completarla.');
  }

  controlButton(label, kind, locked, task, predecessor) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = label;
    button.disabled = locked;
    button.addEventListener('click', () => void this.view.controller.openExecutionControl(kind, task, predecessor));
    return button;
  }

  renderRun(run, state, locked) {
    // Navigation can re-render directly, independently of the outer workspace render.
    $('execution-tasks').replaceChildren();
    $('execution-dependencies').replaceChildren();
    const ordered=[...run.tasks].sort((a,b)=>a.position-b.position);
    if(this.focusRun!==run.id||!ordered.some(t=>t.id===this.focusTask)){this.focusRun=run.id;this.focusTask=recommendedTaskId(run);}
    let guide=document.getElementById('ux-task-guide');
    if(!guide){guide=document.createElement('section');guide.id='ux-task-guide';guide.className='ux-progress';$('execution-tasks').before(guide);}
    const heading=document.createElement('h3');heading.textContent='Trabaja una tarea a la vez';
    const help=document.createElement('p');help.textContent='Lee las instrucciones → registra el trabajo → adjunta evidencia → solicita aprobación si se requiere → completa la tarea. La sugerencia no sustituye permisos ni dependencias.';
    const pos=ordered.findIndex(t=>t.id===this.focusTask);const count=document.createElement('p');count.textContent=pos<0?'Sin tareas':`Tarea ${pos+1} de ${ordered.length}: ${ordered[pos].code}`;
    const controls=document.createElement('div');controls.className='incident-actions';
    for(const [label,index,direction] of [['Tarea anterior',pos-1,'previous'],['Tarea siguiente',pos+1,'next'],['Ver tarea sugerida',ordered.findIndex(t=>t.id===recommendedTaskId(run))]]){
      const button=document.createElement('button');button.type='button';button.className='secondary';if(direction)arrowLabel(button,label,direction);else button.textContent=label;button.disabled=locked||index<0||index>=ordered.length;
      button.addEventListener('click',()=>{this.focusTask=ordered[index].id;focusTaskLocation(run,this.focusTask);this.renderRun(run,state,locked);document.getElementById('ux-task-'+this.focusTask)?.querySelector('summary')?.focus();});controls.append(button);
    }
    guide.replaceChildren(heading,help,count,controls);
    text('execution-run-title', run.versionTitle);
    text('execution-run-meta', `${runLabels[run.status]} · versión ${run.versionNumber} · revisión de ejecución ${run.revision} · ID ${run.id}`);
    $('execution-archived').hidden = run.versionStatus !== 'ARCHIVED';
    text('execution-archived', 'Atención: esta versión fue retirada. Revisa Avisos de seguridad y el contexto vigente antes de continuar; la retirada no sustituye una decisión de seguridad.');
    let progress = document.getElementById('ux-execution-progress');
    if (!progress) { progress = document.createElement('div'); progress.id = 'ux-execution-progress'; progress.className = 'ux-progress'; $('execution-run-meta').after(progress); }
    const finished = run.tasks.filter(t => ['COMPLETED','SKIPPED'].includes(t.status)).length;
    const active = run.tasks.filter(t => t.status === 'IN_PROGRESS').length;
    progress.replaceChildren();
    const caption = document.createElement('p'); caption.textContent = `${finished} de ${run.tasks.length} tareas completadas u omitidas · ${active} en curso. Revisa los requisitos de cada tarea antes de avanzar.`;
    const bar = document.createElement('progress'); bar.max = Math.max(1,run.tasks.length); bar.value = finished; bar.setAttribute('aria-label','Tareas completadas u omitidas');
    progress.append(caption,bar);
    $('execution-finish-reason').hidden = !run.finishReason;
    text('execution-finish-reason', run.finishReason ? 'Motivo de término: ' + run.finishReason : '');
    $('execution-run-actions').hidden = Boolean(state.executionMode);
    $('execution-open-finish').hidden = run.status !== 'IN_PROGRESS';
    $('execution-open-evidence').disabled = locked;
    for (const kind of ['finish', 'security', 'history']) $('execution-open-' + kind).disabled = locked;
    const codes = new Map();
    for (const task of [...run.tasks].sort((a, b) => a.position - b.position)) {
      codes.set(task.id, task.code);
      const row = document.createElement('li');
      const title = document.createElement('strong');
      const instructions = document.createElement('p');
      const controls = document.createElement('p');
      title.textContent = task.code+' · '; title.append(badge(task.status,taskLabels[task.status]));
      instructions.textContent = task.instructions;
      controls.textContent = [
        task.isRequired ? 'Obligatoria' : 'Opcional',
        task.requiresApproval ? 'Requiere aprobación' : '',
        task.requiresEvidence ? 'Requiere evidencia' : ''
      ].filter(Boolean).join(' · ');
      const assignee = document.createElement('p');
      assignee.textContent = task.assignedMembershipId ? 'Responsable · ' + (task.assignedDisplay ?? 'Cuenta asignada') : 'Sin responsable';
      row.append(title, instructions, controls, assignee);
      if (!state.executionDenied && !state.executionMode && state.item.status === 'IN_RESPONSE') {
        const actions = document.createElement('div');
        actions.className = 'incident-actions';
        for (const [mode, label] of [['assignment', 'Asignar responsable'], ['state', 'Cambiar estado']]) {
          if (!canEditExecutionTask(run, task, mode)) continue;
          const button = document.createElement('button');
          button.type = 'button';
          button.className = mode === 'state' ? 'primary' : 'secondary';
          button.textContent = (mode === 'state' ? (task.status === 'IN_PROGRESS' ? 'Actualizar avance' : 'Iniciar o bloquear tarea') : label) + ' · ' + task.code;
          button.disabled = locked;
          button.addEventListener('click', () => void this.view.controller.openExecutionTask(task.id, mode));
          actions.append(button);
        }
        if (actions.childElementCount) row.append(actions);
      }
      if (!state.executionMode) {
        const controls = document.createElement('div');
        controls.className = 'incident-actions';
        if (task.requiresApproval) controls.append(this.controlButton('Aprobación · ' + task.code, 'approval', locked, task.id));
        const evidence = document.createElement('button');
        evidence.type = 'button';
        evidence.className = 'secondary';
        evidence.textContent = 'Evidencias · ' + task.code;
        evidence.disabled = locked;
        evidence.addEventListener('click', () => void this.view.controller.openEvidence(run.id, task.id));
        controls.append(evidence);
        const support = document.createElement('details'); support.className = 'ux-task-tools';
        const summary = document.createElement('summary'); summary.textContent = 'Asistencia y decisiones adicionales · ' + task.code;
        const supportActions = document.createElement('div'); supportActions.className = 'incident-actions'; support.append(summary,supportActions);
        for (const [mode, label] of [['explain', 'Explicar con IA'], ['adapt', 'Adaptar con IA']]) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = mode === 'state' ? 'primary' : 'secondary';
          button.textContent = (mode === 'state' ? (task.status === 'IN_PROGRESS' ? 'Actualizar avance' : 'Iniciar o bloquear tarea') : label) + ' · ' + task.code;
          button.disabled = locked;
          button.addEventListener('click', () => void this.view.controller.openAi(mode, run.id, task.id, task.code));
          supportActions.append(button);
        }
        supportActions.append(this.controlButton('Omisión · ' + task.code, 'skip', locked, task.id));
        row.append(controls,support);
      }
      row.id='ux-task-'+task.id;
      const detail=document.createElement('details');detail.className='guided-task';detail.open=task.id===this.focusTask;
      detail.addEventListener('toggle',()=>{if(detail.open)this.focusTask=task.id;});
      const summary=document.createElement('summary');summary.append(title);detail.append(summary,...row.childNodes);row.append(detail);
      $('execution-tasks').append(row);
    }
    for (const edge of run.dependencies) {
      const row = document.createElement('li');
      row.textContent = codes.get(edge.predecessorTaskId) + ' → ' + codes.get(edge.successorTaskId);
      if (!state.executionMode) row.append(document.createTextNode(' '), this.controlButton(
        'Excepción · ' + row.textContent.trim(), 'dependency', locked, edge.successorTaskId, edge.predecessorTaskId));
      $('execution-dependencies').append(row);
    }
    $('execution-no-dependencies').hidden = Boolean(run.dependencies.length);
  }
}

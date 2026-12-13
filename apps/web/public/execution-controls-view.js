import { controlLabels, executionControlOptions } from './execution-controls.js';
import { taskLabels } from './incident-executions.js';

const $ = id => document.getElementById('execution-control-' + id);
const text = (id, value) => { $(id).textContent = value; };
const actionLabels = {
  request: 'Solicitar', approve: 'Aprobar', reject: 'Rechazar', revoke: 'Revocar excepción',
  complete: 'Completar ejecución', cancel: 'Cancelar ejecución', continue: 'Autorizar continuidad',
  securityCancel: 'Cancelar por seguridad'
};
const eventLabels = {
  REQUESTED: 'Solicitud', APPROVED: 'Aprobación', REJECTED: 'Rechazo',
  CONTINUE: 'Continuidad autorizada', CANCEL: 'Cancelación por seguridad',
  EXECUTION_STARTED: 'Inicio', EXECUTION_COMPLETED: 'Ejecución completada', EXECUTION_CANCELLED: 'Ejecución cancelada',
  EXECUTION_TASK_ASSIGNED: 'Asignación de tarea', EXECUTION_TASK_CHANGED: 'Cambio de estado de tarea',
  STEP_APPROVAL_REQUESTED: 'Solicitud de aprobación', STEP_APPROVAL_APPROVED: 'Tarea aprobada', STEP_APPROVAL_REJECTED: 'Aprobación rechazada',
  SKIP_AUTHORIZATION_REQUESTED: 'Solicitud de omisión', SKIP_AUTHORIZATION_APPROVED: 'Omisión autorizada', SKIP_AUTHORIZATION_REJECTED: 'Omisión rechazada',
  DEPENDENCY_EXCEPTION_REQUESTED: 'Solicitud de excepción', DEPENDENCY_EXCEPTION_APPROVED: 'Excepción aprobada',
  DEPENDENCY_EXCEPTION_REJECTED: 'Excepción rechazada', DEPENDENCY_EXCEPTION_REVOKED: 'Excepción revocada',
  SECURITY_CONTINUITY_AUTHORIZED: 'Continuidad autorizada', SECURITY_EXECUTION_CANCELLED: 'Cancelación por seguridad'
};
const effects = {
  complete: 'Completa la ejecución. El cierre del incidente se gestiona por separado.',
  cancel: 'Cancela la ejecución y conserva su historial.',
  continue: 'Autoriza continuar esta ejecución bajo el aviso de seguridad consultado.',
  securityCancel: 'Cancela esta ejecución por el aviso de seguridad consultado.',
  revoke: 'Revoca la excepción. Si la tarea está en curso quedará bloqueada.'
};

export class ExecutionControlsView {
  constructor(view) {
    this.view = view;
    this.key = '';
    $('more').addEventListener('click', () => void view.controller.moreExecutionControlHistory());
    $('action').addEventListener('change', () => this.fields());
    $('relationship').addEventListener('change', () => this.fields());
    $('form').addEventListener('submit', event => {
      event.preventDefault();
      const fields = Object.fromEntries(['action', 'reason', 'relationship', 'justification', 'impact', 'risk']
        .map(id => [id, $(id).value]));
      void view.controller.saveExecutionControl(fields);
    });
    $('close').addEventListener('click', () => {
      if (view.saving) return;
      if (view.state.conflict || view.state.uncertain) void view.controller.openExecutions();
      else view.controller.emit({ executionMode: null, executionControl: null, executionIssue: '' });
    });
  }

  dirty() {
    return this.key && ['action', 'reason', 'relationship', 'justification', 'impact', 'risk'].some(id => $(id).value);
  }

  fields() {
    const kind = this.view.state.executionControl?.kind;
    const action = $('action').value;
    $('assessment').hidden = action !== 'request' || kind === 'approval';
    $('relationship-field').hidden = action !== 'approve';
    $('justification-field').hidden = action !== 'approve' || $('relationship').value !== 'self';
    const submit = $('form').querySelector('button[type=submit]');
    submit.textContent = ({continue:'Confirmar continuidad de esta ejecución',securityCancel:'Confirmar cancelación por seguridad',cancel:'Confirmar cancelación de ejecución',complete:'Confirmar finalización de ejecución'})[action] ?? 'Registrar decisión de ejecución';
    submit.classList.toggle('ux-danger', ['securityCancel','cancel','revoke','reject'].includes(action));
    text('effect', action === 'approve' && kind === 'skip' ? 'Aprobar marca la tarea como omitida.' : effects[action] ?? '');
  }

  render(state, locked) {
    const control = state.executionMode === 'control' ? state.executionControl : null;
    const run = state.executionRun;
    const key = control ? [run.id, control.kind, control.taskId, control.predecessor].join('/') : '';
    const fresh = this.key !== key;
    this.key = key;
    if (fresh) {
      $('form').reset();
      $('action').replaceChildren();
    }
    $('panel').hidden = !control;
    $('panel').classList.toggle('ux-warning-panel', control?.kind === 'security' && Boolean(control.security?.currentHold));
    $('history').replaceChildren();
    if (!control) {
      text('context', '');
      text('issue', '');
      return;
    }
    const task = run.tasks.find(row => row.id === control.taskId);
    const predecessor = run.tasks.find(row => row.id === control.predecessor);
    text('title', [controlLabels[control.kind], task?.code, predecessor && 'Predecesora ' + predecessor.code].filter(Boolean).join(' · '));
    const context = ['Revisión de ejecución ' + run.revision, 'Revisión de incidente ' + run.incidentRevision];
    if (control.kind === 'finish') {
      const pending = run.tasks.filter(row => !['COMPLETED', 'SKIPPED'].includes(row.status)).length;
      context.push(pending ? 'Tareas por resolver: ' + pending : 'Todas las tareas están completadas u omitidas.');
      if (control.security?.currentHold) context.push('Hay un aviso de seguridad. Consulta su decisión de continuidad o cancelación.');
    }
    if (control.kind === 'security') {
      context.push(control.security.currentHold ? control.security.currentHold.reason : 'Sin aviso de seguridad para esta ejecución.');
      if (control.security.continuityAuthorized) context.push('Continuidad autorizada para este aviso.');
    }
    if (control.satisfaction) {
      context.push({ Unsatisfied: 'Dependencia pendiente', PredecessorCompleted: 'Predecesora completada',
        ApprovedException: 'Excepción vigente' }[control.satisfaction]);
      if (control.revocation) context.push('Motivo de revocación: ' + control.revocation);
    }
    if (!control.complete) context.push('Carga el resto del historial para consultar las acciones disponibles.');
    text('context', context.join(' · '));
    for (const event of control.security?.decisions ?? control.rows) {
      const li = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = (eventLabels[event.action] ?? event.action) + ' · revisión ' + (event.executionRevision ?? event.revision);
      const summary = document.createElement('p');
      const eventTask = run.tasks.find(row => row.id === event.taskId);
      summary.textContent = [new Date(event.occurredAt).toLocaleString('es-CL'), eventTask?.code,
        taskLabels[event.taskStatus], event.reason].filter(Boolean).join(' · ');
      li.append(heading, summary);
      if (event.impact || event.residualRisk || event.selfApproval) {
        const detail = document.createElement('p');
        detail.textContent = [event.impact && 'Impacto: ' + event.impact, event.residualRisk && 'Riesgo residual: ' + event.residualRisk,
          event.selfApproval && 'Autoaprobación: ' + event.selfApprovalJustification].filter(Boolean).join(' · ');
        li.append(detail);
      }
      $('history').append(li);
    }
    $('more').hidden = control.next === null;
    $('more').disabled = locked;
    const options = executionControlOptions(state.item, run, control);
    const selected = $('action').value;
    $('action').replaceChildren(new Option('Selecciona una acción', ''), ...options.map(action => new Option(actionLabels[action], action)));
    if (options.includes(selected)) $('action').value = selected;
    $('form').hidden = !options.length;
    $('fields').disabled = locked;
    this.fields();
    $('close').disabled = this.view.saving;
    text('close', state.conflict || state.uncertain ? 'Descartar y actualizar ejecución' : 'Cerrar control de ejecución');
    text('issue', this.view.saving ? 'Registrando acción…' : state.executionIssue ?? '');
    if (fresh) $('title').focus();
  }
}

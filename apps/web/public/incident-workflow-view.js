import { workflowTargets,targetLabels,blockerLabels } from './incident-workflow-api.js';
import { statusLabels } from './home.js';
const $=id=>document.getElementById(id),text=(id,v)=>{$(id).textContent=v;};
const yes=v=>v?'Sí':'No';
export class IncidentWorkflowView{
 constructor(view){this.view=view;this.key='';
  $('detail-workflow').addEventListener('click',()=>void view.controller.openWorkflow());
  $('workflow-edit').addEventListener('click',()=>void view.controller.beginWorkflow());
  $('workflow-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openWorkflow();});
  $('workflow-compare').addEventListener('click',()=>void view.controller.workflowLatest());
  $('workflow-reload').addEventListener('click',()=>{if(!view.saving)void view.controller.openWorkflow();});
  $('workflow-target').addEventListener('change',()=>this.targetChanged());
  for(const id of ['workflow-reason','workflow-resolution'])$(id).addEventListener('input',()=>{text('workflow-validation','');$(id).removeAttribute('aria-invalid');});
  $('workflow-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
 }
 dirty(){return this.view.state.workflowEditing&&!!($('workflow-reason').value||$('workflow-resolution').value||$('workflow-target').value!==workflowTargets[this.view.state.editBase.status][0]);}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartará el cambio de estado que aún no has guardado. ¿Quieres continuar?'));}
 targetChanged(){const target=$('workflow-target').value;$('workflow-resolution-field').hidden=target!=='Resolved';text('workflow-effect',target==='Resolved'?'La resolución quedará registrada. Resolver no cierra el incidente: exige después revisar y aceptar el riesgo residual.':target==='Discarded'?'El incidente quedará descartado y sus ediciones ordinarias se bloquearán hasta reabrirlo. El historial se conserva.':['CLOSED','DISCARDED'].includes(this.view.state.editBase?.status)?'Reabrir devuelve el incidente a evaluación y obliga a revisar nuevamente las decisiones de cierre.':'El cambio de estado conserva el historial. Volver desde Resuelto retira la resolución vigente y exige una nueva revisión antes del cierre.');}
 async submit(){const s=this.view.state;if(s.phase!=='workflow'||!s.workflowEditing||s.conflict||s.uncertain)return;
  const fields={targetState:$('workflow-target').value,resolution:$('workflow-resolution').value,reason:$('workflow-reason').value};
  const bad=!workflowTargets[s.editBase.status].includes(fields.targetState)?'workflow-target':!fields.reason.trim()||fields.reason.length>2000?'workflow-reason':fields.targetState==='Resolved'&&(!fields.resolution.trim()||fields.resolution.length>4000)?'workflow-resolution':null;
  if(bad){text('workflow-validation',bad==='workflow-resolution'?'Describe la resolución, hasta 4000 caracteres.':bad==='workflow-reason'?'Explica el motivo del cambio, hasta 2000 caracteres.':'Selecciona una transición disponible.');$(bad).setAttribute('aria-invalid','true');$(bad).focus();return;}
  await this.view.controller.saveWorkflow(fields);
 }
 render(s){const visible=['workflow','saving-workflow'].includes(s.phase),loading=s.phase==='loading-workflow',saving=s.phase==='saving-workflow',locked=saving||s.conflict||s.uncertain;
  $('incident-workflow').hidden=!visible;$('detail-workflow').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Ciclo de vida y preparación de cierre');text('incident-subtitle','Revisa el estado, registra una resolución y consulta los requisitos vigentes.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando estado y preparación de cierre…');}
  $('workflow-form').hidden=!visible||!s.workflowEditing;$('workflow-conflict').hidden=!visible||!s.workflowEditing||!(s.conflict||s.uncertain);
  if(!visible||!s.workflowEditing){this.key='';$('workflow-form').reset();$('workflow-target').replaceChildren();for(const id of ['workflow-base','workflow-validation','workflow-issue','workflow-comparison','workflow-effect'])text(id,'');for(const id of ['workflow-target','workflow-reason','workflow-resolution'])$(id).removeAttribute('aria-invalid');}
  $('workflow-facts').replaceChildren();$('workflow-blockers').replaceChildren();$('workflow-counts').replaceChildren();
  if(!visible){for(const id of ['workflow-summary','workflow-resolution-current','workflow-readiness-note'])text(id,'');return;}
  const i=s.item,r=s.readiness;text('workflow-summary',`${i.title} · ${statusLabels[i.status]} · revisión ${i.revision}.`);text('workflow-resolution-current',i.resolution??'Sin resolución registrada.');
  for(const [label,value] of [['Clasificación completa',yes(r.classificationComplete)],['Responsable activo con escritura',yes(r.assignedWriterActive)],['Aprobación administrativa por máximo histórico',r.administrativeApprovalRequired?'Requerida':'No requerida por severidad'],['Evaluación de riesgo vigente',yes(r.residualRiskEvaluated)],['Aceptación de riesgo vigente',yes(r.riskReview.acceptanceCurrent)],['Solicitud de cierre',r.closureReview?`${({Pending:'Pendiente',Approved:'Aprobada',Rejected:'Rechazada',Invalidated:'Invalidada'})[r.closureReview.status]} · revisión ${r.closureReview.requestedAtRevision}`:'Sin solicitud'],['Solicitud vigente',yes(r.closureRequestCurrent)],['Aviso de seguridad en ejecución activa',yes(r.activeSecurityHoldId!==null)],['Continuidad registrada',yes(r.continuityAuthorized)],['Archivos activos no disponibles',r.activeUnavailableFiles],['Aprobaciones históricas de excepciones',r.historicalDependencyApprovals],['Revocaciones de excepciones',r.dependencyRevocations]]){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=String(value);div.append(dt,dd);$('workflow-facts').append(div);}
  text('workflow-readiness-note',r.blockers.length?'Existen requisitos pendientes para cerrar. Este diagnóstico requiere revisión humana y puede cambiar.':'La API no informa bloqueos estructurales en esta consulta. La decisión final exige permisos y contexto vigentes; no constituye una autorización automática.');
  for(const code of r.blockers){const li=document.createElement('li');li.textContent=blockerLabels[code]??'Existe un requisito adicional del servidor. Actualiza el diagnóstico antes de continuar.';$('workflow-blockers').append(li);}
  for(const [name,rows] of [['Ejecuciones',r.executions],['Tareas',r.tasks],['Evidencias',r.evidence]]){const p=document.createElement('p');p.textContent=name+': '+(rows.length?rows.map(x=>`${x.status}: ${x.count}`).join(' · '):'Sin registros');$('workflow-counts').append(p);}
  $('workflow-edit').hidden=s.workflowEditing;$('workflow-refresh').disabled=saving;if(!s.workflowEditing)return;
  const key=[s.organization,s.editBase.id,s.editBase.revision].join('/');if(this.key!==key){$('workflow-form').reset();$('workflow-target').replaceChildren(...workflowTargets[s.editBase.status].map(t=>new Option(targetLabels[t],t)));this.key=key;this.targetChanged();$('workflow-editor-title').tabIndex=-1;$('workflow-editor-title').focus();}
  text('workflow-base',`Revisión a confirmar: ${s.editBase.revision}. Estado de origen: ${statusLabels[s.editBase.status]}.`);$('workflow-target').disabled=locked;for(const id of ['workflow-reason','workflow-resolution'])$(id).readOnly=locked;$('workflow-save').disabled=locked;text('workflow-save',saving?'Guardando estado…':'Confirmar cambio de estado');
  const issue=s.conflict?'Cambió el incidente o una condición de su ciclo de vida. Tus campos y la revisión original se conservan; consulta la versión vigente.':s.uncertain?'No pudimos confirmar si se registró el cambio. Consulta el estado y el historial antes de volver a intentarlo. No se reenviará automáticamente.':s.errorStatus!==null?'No pudimos registrar el cambio. Revisa el destino, el motivo y la resolución.':'';text('workflow-issue',issue);$('workflow-issue').hidden=!issue;
  $('workflow-compare').disabled=s.latestLoading;$('workflow-reload').disabled=s.latestLoading;text('workflow-comparison',s.latestLoading?'Consultando estado actual…':s.latestError!==null?'No pudimos consultar la versión actual.':s.latest?`Versión consultada · revisión ${s.latest.revision}: ${statusLabels[s.latest.status]}. Requisitos pendientes: ${s.latestReadiness.blockers.length}. La revisión del formulario permanece fija.`:'');
 }
}

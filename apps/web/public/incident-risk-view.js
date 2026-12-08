import { countLabel } from './ux.js';
import { currentInputs } from './incident-severity-api.js';
import { statusLabels,severityLabels } from './home.js';
const $=id=>document.getElementById(id),text=(id,v)=>{$(id).textContent=v;};
const date=v=>new Date(v).toLocaleString('es-CL',{dateStyle:'medium',timeStyle:'short'});
export class IncidentRiskView{
 constructor(view){this.view=view;this.key='';
  for(const id of ['detail-risk','workflow-risk'])$(id).addEventListener('click',()=>{if(view.leaveConfirmed())void view.controller.openRisk();});
  $('risk-edit').addEventListener('click',()=>void view.controller.beginRisk());
  $('risk-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openRisk();});
  $('risk-workflow').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openWorkflow();});
  $('risk-more').addEventListener('click',()=>void view.controller.loadRiskHistory());
  $('risk-compare').addEventListener('click',()=>void view.controller.riskLatest());
  $('risk-reload').addEventListener('click',()=>{if(!view.saving)void view.controller.openRisk();});
  $('risk-self').addEventListener('change',()=>{$('risk-justification-field').hidden=$('risk-self').value!=='yes';});
  for(const id of ['risk-decision','risk-assessment','risk-reason','risk-self','risk-justification'])$(id).addEventListener('input',()=>{text('risk-validation','');$(id).removeAttribute('aria-invalid');});
  $('risk-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
 }
 dirty(){return this.view.state.riskEditing&&['risk-decision','risk-assessment','risk-reason','risk-self','risk-justification'].some(id=>!!$(id).value);}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartará la evaluación de riesgo que aún no has guardado. ¿Quieres continuar?'));}
 async submit(){const s=this.view.state;if(s.phase!=='risk'||!s.riskEditing||s.conflict||s.uncertain)return;
  const decision=$('risk-decision').value,self=$('risk-self').value,fields={acceptResidualRisk:decision==='accept',assessment:$('risk-assessment').value,reason:$('risk-reason').value,selfReview:self==='yes',selfReviewJustification:$('risk-justification').value};
  const prose=(v,max)=>!!v.trim()&&v.length<=max&&!v.includes('\0');
  const bad=!['accept','reject'].includes(decision)?'risk-decision':!prose(fields.assessment,4000)?'risk-assessment':!prose(fields.reason,2000)?'risk-reason':!['yes','no'].includes(self)?'risk-self':fields.selfReview&&!prose(fields.selfReviewJustification,2000)?'risk-justification':null;
  if(bad){text('risk-validation',bad==='risk-decision'?'Selecciona aceptación o rechazo explícitamente.':bad==='risk-self'?'Declara si eres la persona responsable asignada al incidente.':bad==='risk-assessment'?'Describe la evaluación, hasta 4000 caracteres.':bad==='risk-justification'?'Justifica por separado la evaluación de tu propio incidente, hasta 2000 caracteres.':'Explica el motivo, hasta 2000 caracteres.');$(bad).setAttribute('aria-invalid','true');$(bad).focus();return;}
  await this.view.controller.saveRisk(fields);
 }
 render(s){const visible=['risk','saving-risk'].includes(s.phase),loading=s.phase==='loading-risk',saving=s.phase==='saving-risk',locked=saving||s.conflict||s.uncertain;
  $('incident-risk').hidden=!visible;$('detail-risk').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Evaluación de riesgo residual');text('incident-subtitle','Revisa el contexto y registra una decisión administrativa para preparar el cierre.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando riesgo, contexto e historial…');}
  $('risk-form').hidden=!visible||!s.riskEditing;$('risk-conflict').hidden=!visible||!s.riskEditing||!(s.conflict||s.uncertain);
  if(!visible||!s.riskEditing){this.key='';$('risk-form').reset();$('risk-justification-field').hidden=true;for(const id of ['risk-base','risk-validation','risk-issue','risk-comparison'])text(id,'');for(const id of ['risk-decision','risk-self','risk-assessment','risk-reason','risk-justification'])$(id).removeAttribute('aria-invalid');}
  $('risk-inputs').replaceChildren();$('risk-history').replaceChildren();
  if(!visible){for(const id of ['risk-summary','risk-current','risk-resolution','risk-context-summary','risk-history-status'])text(id,'');return;}
  const i=s.item,r=s.readiness,risk=r.riskReview,latest=risk.latestReview;
  text('risk-summary',`${i.title} · ${statusLabels[i.status]} · revisión ${i.revision}.`);
  text('risk-current',latest?(risk.isCurrent?`Evaluación vigente · ${latest.acceptResidualRisk?'Riesgo aceptado':'Riesgo rechazado'} · revisión ${latest.incidentRevision}.`:`Sin evaluación vigente. La decisión histórica de revisión ${latest.incidentRevision} requiere una nueva revisión del contexto y la autorización.`):'Sin evaluación de riesgo registrada.');
  text('risk-resolution',i.resolution??'Sin resolución registrada.');
  text('risk-context-summary',`Clasificación: ${i.severity===null?'Pendiente':severityLabels[i.severity]}. Máximo histórico: ${i.maximumSeverityReached===null?'Sin máximo clasificado':severityLabels[i.maximumSeverityReached]}. Aprobación administrativa por máximo: ${r.administrativeApprovalRequired?'requerida':'no requerida por severidad'}. Archivos activos no disponibles: ${r.activeUnavailableFiles}. Aprobaciones históricas de excepciones: ${r.historicalDependencyApprovals}. Revocaciones: ${r.dependencyRevocations}. Aviso en ejecución activa: ${r.activeSecurityHoldId?'sí':'no'}. Continuidad registrada: ${r.continuityAuthorized?'sí':'no'}. `+[['Ejecuciones',r.executions],['Tareas',r.tasks],['Evidencias',r.evidence]].map(([name,rows])=>name+': '+(rows.length?rows.map(x=>`${countLabel(x.status)} (${x.count})`).join(', '):'sin registros')).join(' · '));
  for(const [label,value] of currentInputs(i)){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;div.append(dt,dd);$('risk-inputs').append(div);}
  for(const review of s.riskHistory){const li=document.createElement('li'),h=document.createElement('strong'),meta=document.createElement('small');h.textContent=`${review.acceptResidualRisk?'Aceptación':'Rechazo'} · revisión ${review.incidentRevision}`;meta.textContent=`${date(review.occurredAt)} · Evaluador: ${review.actorUserId}`;li.append(h,meta);for(const [label,value] of [['Evaluación',review.assessment],['Motivo',review.reason],['Evaluación del propio incidente',review.selfReview?'Sí':'No'],['Justificación separada',review.selfReviewJustification]])if(value!==null){const p=document.createElement('p');p.textContent=label+': '+value;li.append(p);}const p=document.createElement('p');p.textContent=latest?.id===review.id?(risk.isCurrent?'Esta es la evaluación vigente consultada.':'Última evaluación histórica; actualmente no vigente.'):'Evaluación histórica sustituida por una posterior.';li.append(p);$('risk-history').append(li);}
  text('risk-history-status',s.riskHistoryLoading?'Consultando evaluaciones…':s.riskHistoryError!==null?'No pudimos consultar el historial. Actualiza si cambió el contexto.':s.riskHistory.length?'Orden cronológico por revisión. La vigencia corresponde a la consulta actual.':'Sin evaluaciones en la página consultada.');$('risk-more').hidden=s.riskEditing||s.riskNext===null&&s.riskHistoryError===null;$('risk-more').disabled=s.riskHistoryLoading;
  $('risk-edit').hidden=s.riskEditing||i.status!=='RESOLVED'||!r.classificationComplete;for(const id of ['risk-refresh','risk-workflow'])$(id).disabled=saving;
  if(!s.riskEditing)return;const key=[s.organization,s.editBase.id,s.editBase.revision,s.riskBaseReadiness.closureContextToken].join('/');
  if(this.key!==key){$('risk-form').reset();$('risk-justification-field').hidden=true;this.key=key;$('risk-editor-title').tabIndex=-1;$('risk-editor-title').focus();}
  text('risk-base',`Revisión a confirmar: ${s.editBase.revision}. Se conserva el contexto consultado; cualquier cambio relevante exige revisarlo de nuevo. Solo ORG_ADMIN activo de esta organización puede registrar la evaluación.`);
  for(const id of ['risk-decision','risk-self'])$(id).disabled=locked;for(const id of ['risk-assessment','risk-reason','risk-justification'])$(id).readOnly=locked;$('risk-save').disabled=locked;text('risk-save',saving?'Registrando evaluación…':'Confirmar evaluación de riesgo');
  const issue=s.conflict?'Cambió el incidente, el contexto o una condición de cierre. Tus campos se conservan; consulta el contexto actual antes de evaluar de nuevo.':s.uncertain?'No pudimos confirmar si se registró la decisión. Consulta la evaluación y su historial antes de repetirla; no se reenviará automáticamente.':s.errorStatus!==null?'No pudimos registrar la evaluación. Revisa la decisión, los textos y si eres la persona responsable asignada; esa declaración debe coincidir con el servidor.':'';text('risk-issue',issue);$('risk-issue').hidden=!issue;$('risk-compare').disabled=s.latestLoading;$('risk-reload').disabled=s.latestLoading;
  text('risk-comparison',s.latestLoading?'Consultando contexto actual…':s.latestError!==null?'No pudimos consultar el contexto actual.':s.latest?`Versión consultada · revisión ${s.latest.revision}: ${statusLabels[s.latest.status]}. Contexto ${s.latestReadiness.closureContextToken===s.riskBaseReadiness.closureContextToken?'sin cambio detectado':'distinto del formulario'}. La revisión y el contexto originales permanecen fijos.`:'');
 }
}

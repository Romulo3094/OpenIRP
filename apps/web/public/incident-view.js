import { enhanceIncidentHistory } from './change-comparison.js';
import { pageSizeControl, tablePageSummary } from './home.js';
import { IncidentAiView } from './incident-ai-view.js';
import { IncidentEvidenceView } from './incident-evidence-view.js';
import { IncidentExecutionView } from './incident-execution-view.js';
import { IncidentClosureView } from './incident-closure-view.js';
import { IncidentRiskView } from './incident-risk-view.js';
import { IncidentWorkflowView } from './incident-workflow-view.js';
import { classificationInputs,ruleLabels } from './incident-severity-api.js';
import { criticalityLabels } from './incident-criticality-api.js';
import { contextFields,contextLabels } from './incident-context-api.js';
import { impactFields,impactLabels } from './incident-impact-api.js';
import { IncidentSeverityView } from './incident-severity-view.js';
import { IncidentCriticalityView } from './incident-criticality-view.js';
import { IncidentContextView } from './incident-context-view.js';
import { IncidentImpactView } from './incident-impact-view.js';
import { IncidentCapabilitiesView } from './incident-capabilities-view.js';
import { IncidentAssetsView } from './incident-assets-view.js';
import { IncidentChangeView } from './incident-change-view.js';
import { IncidentController } from './incidents.js';
import { statusLabels, severityLabels } from './home.js';
const $=id=>document.getElementById(id);
const text=(id,value)=>{$(id).textContent=value;};
const date=value=>new Date(value).toLocaleString('es-CL',{dateStyle:'medium',timeStyle:'short'});
const actions={
  EVIDENCE_REGISTERED:'Evidencia registrada', OPERATIONAL_REVIEWED:'Revisión operativa registrada',
  STEP_APPROVAL_REQUESTED:'Aprobación de tarea solicitada', STEP_APPROVAL_APPROVED:'Tarea aprobada',
  STEP_APPROVAL_REJECTED:'Aprobación de tarea rechazada', SKIP_AUTHORIZATION_REQUESTED:'Omisión solicitada',
  SKIP_AUTHORIZATION_APPROVED:'Omisión autorizada', SKIP_AUTHORIZATION_REJECTED:'Omisión rechazada',
  DEPENDENCY_EXCEPTION_REQUESTED:'Excepción de dependencia solicitada', DEPENDENCY_EXCEPTION_APPROVED:'Excepción aprobada',
  DEPENDENCY_EXCEPTION_REJECTED:'Excepción rechazada', DEPENDENCY_EXCEPTION_REVOKED:'Excepción revocada',
  EXECUTION_COMPLETED:'Ejecución completada', EXECUTION_CANCELLED:'Ejecución cancelada',
  SECURITY_CONTINUITY_AUTHORIZED:'Continuidad autorizada', SECURITY_EXECUTION_CANCELLED:'Cancelación por seguridad',
  EXECUTION_TASK_ASSIGNED:'Responsable de tarea actualizado',EXECUTION_TASK_CHANGED:'Estado de tarea actualizado',EXECUTION_STARTED:'Ejecución iniciada',CLOSURE_REQUESTED:'Cierre solicitado',CLOSURE_APPROVED:'Cierre aprobado',CLOSURE_REJECTED:'Solicitud de cierre rechazada',CLOSURE_RISK_REVIEWED:'Riesgo residual evaluado',CAPABILITY_ASSESSED:'Capacidad evaluada',CAPABILITY_INHERITED:'Herencia de capacidad actualizada',ASSET_REPORTED:'Activo observado registrado',ASSET_ATTACHED:'Activo asociado desde inventario',ASSET_LINKED:'Observación vinculada al inventario',STATE_CHANGED:'Estado actualizado',REGISTERED:'Incidente registrado',UPDATED:'Información actualizada',ASSIGNED:'Responsable actualizado',IMPACT_ASSESSED:'Impacto evaluado',CONTEXT_ASSESSED:'Contexto evaluado',CRITICALITY_ASSESSED:'Criticidad evaluada',SEVERITY_ASSESSED:'Severidad evaluada',TRANSITIONED:'Estado actualizado'};
export class IncidentView {
  constructor(api, callbacks) {
    this.callbacks=callbacks;this.previousOrg='';this.previousPhase='idle';
    this.controller=new IncidentController(api,s=>this.render(s),callbacks.expired,callbacks.saved);
    this.changeView=new IncidentChangeView(this);
    this.assetsView=new IncidentAssetsView(this);
    this.capabilitiesView=new IncidentCapabilitiesView(this);
    this.impactView=new IncidentImpactView(this);
    this.contextView=new IncidentContextView(this);
    this.criticalityView=new IncidentCriticalityView(this);
    this.severityView=new IncidentSeverityView(this);
    this.workflowView=new IncidentWorkflowView(this);
    this.riskView=new IncidentRiskView(this);
    this.closureView=new IncidentClosureView(this);
    this.executionView=new IncidentExecutionView(this);
    this.evidenceView=new IncidentEvidenceView(this);
    this.aiView=new IncidentAiView(this);
    $('incident-new').addEventListener('click',()=>{if(!this.leaveConfirmed())return;$('incident-form').reset();void this.controller.begin();$('inc-title').focus();});
    $('incident-refresh').addEventListener('click',()=>void this.controller.list(this.state.skip));
    $('incident-previous').addEventListener('click',()=>void this.controller.list(Math.max(0,this.state.skip-this.controller.listLimit)));
    $('incident-next').addEventListener('click',()=>{if(this.state.nextSkip!==null)void this.controller.list(this.state.nextSkip);});
    this.pageSize=pageSizeControl('Incidentes por página',this.controller.listLimit,size=>void this.controller.setListPageSize(size));
    $('incident-list-status').after(this.pageSize.element);
    $('incident-back').addEventListener('click',()=>{if(!this.leaveConfirmed())return;if(this.state.item&&this.state.phase!=='detail')void this.controller.open(this.state.item.id);else void this.controller.list();});
    $('detail-refresh').addEventListener('click',()=>void this.controller.open(this.state.item.id));
    $('history-more').addEventListener('click',()=>void this.controller.history());
    $('category-more').addEventListener('click',()=>void this.controller.categories());
    $('incident-form').addEventListener('submit',event=>{event.preventDefault();void this.submit();});
    for(const id of ['inc-title','inc-category','inc-description']) $(id).addEventListener('input',()=>{this.error(id);text('description-count',`${$('inc-description').value.length}/4000`);});
    this.render(this.state);
  }
  get state(){return this.controller.state;}
  get saving(){return this.state.phase.startsWith('saving');}
  clear(){this.controller.clear();}
  setOrganizations(rows){this.controller.setOrganizations(rows);}
  setOrganization(org){this.controller.setOrganization(org);}
  list(){return this.controller.list();}
  open(id){return this.controller.open(id);}
  leaveConfirmed(){if(['ai','saving-ai'].includes(this.state.phase))return this.aiView.confirmLeave();if(['loading-evidence','evidence','saving-evidence'].includes(this.state.phase))return this.evidenceView.confirmLeave();if(['executions','saving-executions'].includes(this.state.phase))return this.executionView.confirmLeave();if(['closure','saving-closure'].includes(this.state.phase))return this.closureView.confirmLeave();if(['risk','saving-risk'].includes(this.state.phase))return this.riskView.confirmLeave();if(['workflow','saving-workflow'].includes(this.state.phase))return this.workflowView.confirmLeave();if(['severity','saving-severity'].includes(this.state.phase))return this.severityView.confirmLeave();if(['criticality','saving-criticality'].includes(this.state.phase))return this.criticalityView.confirmLeave();if(['context','saving-context'].includes(this.state.phase))return this.contextView.confirmLeave();if(['impact','saving-impact'].includes(this.state.phase))return this.impactView.confirmLeave();if(['capabilities','saving-capability'].includes(this.state.phase))return this.capabilitiesView.confirmLeave();if(['assets','saving-assets'].includes(this.state.phase))return this.assetsView.confirmLeave();if(['change','saving-change'].includes(this.state.phase))return this.changeView.confirmLeave();return !['form','saving'].includes(this.state.phase)||(!this.saving && (!$('inc-title').value && !$('inc-description').value && !$('inc-category').value || window.confirm('Se descartará el registro que aún no has guardado. ¿Quieres continuar?')));}
  error(id,message=''){$(id).setAttribute('aria-invalid',String(!!message));text(id+'-error',message);$(id+'-error').hidden=!message;}
  async submit(){
    if(this.saving||this.state.uncertain||this.state.errorStatus===403)return;
    const fields={title:$('inc-title').value,categoryId:$('inc-category').value,description:$('inc-description').value||null};
    const errors={'inc-title':!fields.title.trim()?'Escribe un título para identificar el incidente.':fields.title.length>200?'Usa hasta 200 caracteres.':'',
      'inc-category':!this.state.categories.some(c=>c.id===fields.categoryId)?'Selecciona una categoría disponible.':'',
      'inc-description':fields.description?.length>4000?'Usa hasta 4000 caracteres.':''};
    for(const [id,message] of Object.entries(errors))this.error(id,message);
    const first=Object.keys(errors).find(id=>errors[id]);if(first){$(first).focus();return;}
    await this.controller.create(fields);
  }
  render(s){
    const form=['form','saving'].includes(s.phase),detail=s.phase==='detail',list=s.phase==='list';
    if(s.organization!==this.previousOrg||!form&&['form','saving'].includes(this.previousPhase)){$('incident-form').reset();for(const id of ['inc-title','inc-category','inc-description'])this.error(id);}
    $('incident-list').hidden=!list;$('incident-detail').hidden=!detail;$('incident-editor').hidden=!form;
    $('incident-feedback').hidden=!['idle','loading','loading-detail','error'].includes(s.phase);
    $('incident-back').hidden=!(form||detail||s.phase==='loading-detail');$('incident-back').disabled=this.saving;
    $('incident-new').hidden=form||detail||s.phase==='loading-detail';$('incident-new').disabled=!s.organization||this.saving;
    $('incident-refresh').hidden=form||detail||s.phase==='loading-detail';$('incident-refresh').disabled=!s.organization||s.phase==='loading';
    text('incident-title',form?'Registrar incidente':detail?'Detalle del incidente':'Incidentes');
    text('incident-subtitle',form?'Registra los hechos conocidos. Podrás completar la evaluación después.':detail?'Información actual y trazabilidad de los cambios registrados.':'Consulta los incidentes de tu organización o registra un nuevo reporte.');
    text('incident-feedback',s.phase==='loading'||s.phase==='loading-detail'?'Consultando información…':s.phase==='error'?[403,404].includes(s.errorStatus)?'No se puede acceder a esta información. Actualiza tu sesión o selecciona otra organización.':'No pudimos completar la consulta. Pulsa Actualizar para intentarlo nuevamente.':'Selecciona una organización para comenzar.');
    $('incident-workspace').setAttribute('aria-busy',String(this.saving||s.phase.startsWith('loading')));
    $('incident-list-rows').replaceChildren();
    this.pageSize.select.value=String(this.controller.listLimit);this.pageSize.select.disabled=!list;
    $('incident-previous').disabled=!list||s.skip===0;$('incident-next').disabled=!list||s.nextSkip===null;
    if(list){
      text('incident-list-status',tablePageSummary(s.skip,this.controller.listLimit,s.items.length)+'. Orden por identificador.');
      $('incident-list-table').scrollTop=0;
      $('incident-list-table').hidden=!s.items.length;$('incident-previous').disabled=s.skip===0;$('incident-next').disabled=s.nextSkip===null;
      for(const item of s.items){
        const row=document.createElement('tr');const title=document.createElement('td');const button=document.createElement('button');button.className='incident-link';button.textContent=item.title;button.addEventListener('click',()=>void this.open(item.id));title.append(button);
        const status=document.createElement('td');status.textContent=statusLabels[item.status]??'Estado no reconocido';const severity=document.createElement('td');severity.textContent=item.severity?severityLabels[item.severity]:'Pendiente de evaluar';const time=document.createElement('td');time.textContent=date(item.createdAt);row.append(title,status,severity,time);$('incident-list-rows').append(row);
      }
    }
    text('incident-result',s.created?'Incidente registrado correctamente.':s.savedMessage??'');$('incident-result').hidden=!s.created&&!s.savedMessage;
    if(detail){
      const i=s.item;text('detail-title',i.title);text('detail-description',i.description||'Sin descripción registrada.');text('detail-id',i.id);text('detail-status',statusLabels[i.status]??'Estado no reconocido');text('detail-severity',i.severity?severityLabels[i.severity]:'Pendiente de evaluar');text('detail-maximum',i.maximumSeverityReached?severityLabels[i.maximumSeverityReached]??'No disponible':'Sin clasificación previa');text('detail-revision',String(i.revision));text('detail-created',date(i.createdAt));text('detail-category',i.categoryName??s.categories.find(c=>c.id===i.categoryId)?.name??'Categoría registrada');text('detail-assigned',i.assignedDisplay??s.candidates.find(c=>c.membershipId===i.assignedMembershipId)?.email??(i.assignedMembershipId?'Responsable asignado':'Sin responsable asignado'));
      text('detail-assessment',`Impacto CIA: ${i.isImpactAssessmentComplete?'completo':'pendiente'} · Contexto: ${i.isContextAssessmentComplete?'completo':'pendiente'} · Criticidad: ${i.isCriticalityAssessmentComplete?'completa':'pendiente'}`);
    } else { for(const id of ['detail-title','detail-description','detail-id','detail-status','detail-severity','detail-maximum','detail-revision','detail-created','detail-category','detail-assigned','detail-assessment'])text(id,''); }
    $('incident-history').replaceChildren();
    for(const e of s.events){const entry=document.createElement('li');const heading=document.createElement('strong');heading.textContent=actions[e.action]??'Cambio registrado';const meta=document.createElement('small');meta.textContent=`Revisión ${e.revision} · ${date(e.occurredAt)} · ${e.actorDisplay??'Cuenta histórica'}`;entry.append(heading,meta);if(e.reason){const reason=document.createElement('p');reason.textContent=e.reason;entry.append(reason);}if(e.action==='IMPACT_ASSESSED'){const snapshot=document.createElement('p');snapshot.textContent=Object.entries(impactFields).map(([field,label])=>label+': '+(e[field]===null?'Desconocido / pendiente':impactLabels[e[field]])).join(' · ');entry.append(snapshot);}if(e.action==='CONTEXT_ASSESSED'){const snapshot=document.createElement('p');snapshot.textContent=Object.entries(contextFields).map(([field,label])=>label+': '+(e[field]===null?'Desconocido / pendiente':contextLabels[field][e[field]])).join(' · ');entry.append(snapshot);}if(e.action==='CRITICALITY_ASSESSED'){const d=e.details.criticalityAssessment;const snapshot=document.createElement('p');snapshot.textContent=`Criticidad: ${e.assessedCriticality===null?'Desconocida':criticalityLabels[e.assessedCriticality]} · Activos reportados: ${d.assetCount} · Criticidad reportada desconocida: ${d.unknownReportedCriticalityCount}.`;entry.append(snapshot);if(d.reevaluationJustification){const justification=document.createElement('p');justification.textContent='Justificación de reevaluación: '+d.reevaluationJustification;entry.append(justification);}}if(e.closureReview){const c=e.closureReview,p=document.createElement('p');p.textContent='Solicitud de cierre: '+({Pending:'Pendiente',Approved:'Aprobada',Rejected:'Rechazada',Invalidated:'Invalidada'})[c.status]+' · solicitada en revisión '+c.requestedAtRevision+(c.decisionRevision===null?'':' · decisión en revisión '+c.decisionRevision)+(c.selfApproval?' · Autoaprobación excepcional: '+c.selfApprovalJustification:'');entry.append(p);}if(e.details?.workflow){const p=document.createElement('p');p.textContent='Estado: '+statusLabels[e.details.workflow.from]+' → '+statusLabels[e.details.workflow.to]+(e.resolution?' · Resolución: '+e.resolution:'');entry.append(p);}if(e.details?.classification){const c=e.details.classification,snapshot=document.createElement('p');snapshot.textContent=`Severidad registrada: ${c.severity===null?'Pendiente':severityLabels[c.severity]} · Máximo: ${c.maximumSeverityReached===null?'Sin máximo clasificado':severityLabels[c.maximumSeverityReached]} · ${c.ruleVersion} · ${c.ruleVersion==='openirp-severity-v1'?(ruleLabels[c.matchedRule]??c.matchedRule):c.matchedRule}.`;const inputs=document.createElement('p');inputs.textContent=classificationInputs(c.inputs).map(([k,v])=>k+': '+v).join(' · ');entry.append(snapshot,inputs);}$('incident-history').append(entry);}
    enhanceIncidentHistory(s.events);
    text('history-status',s.historyLoading?'Consultando historial…':s.historyError!==null?'No se pudo consultar el historial. Puedes volver a intentarlo.':s.events.length?'Orden cronológico por revisión.':'Sin eventos consultados.');
    $('history-more').hidden=s.nextAfterRevision===null&&s.historyError===null;$('history-more').disabled=s.historyLoading;text('history-more',s.historyError!==null?'Reintentar historial':'Cargar más cambios');
    const current=$('inc-category').value;$('inc-category').replaceChildren(new Option(s.catalogLoading?'Cargando categorías…':'Selecciona una categoría',''),...s.categories.map(c=>new Option(c.name,c.id)));$('inc-category').value=current;
    $('inc-category').disabled=this.saving||s.catalogLoading;$('inc-title').readOnly=this.saving;$('inc-description').readOnly=this.saving;
    $('incident-save').disabled=this.saving||s.catalogLoading||!s.categories.length||s.uncertain||s.errorStatus===403;text('incident-save',this.saving?'Registrando…':'Registrar incidente');
    $('category-more').hidden=s.categoryNextSkip===null&&s.catalogError===null;$('category-more').disabled=this.saving||s.catalogLoading;text('category-more',s.catalogError!==null?'Reintentar categorías':'Cargar más categorías');
    text('category-status',s.catalogError!==null?'No se pudieron cargar las categorías.':!s.catalogLoading&&!s.categories.length?'No hay categorías activas disponibles.':'');
    const issue=s.uncertain?'No pudimos confirmar si el registro se completó. Vuelve al listado y actualízalo antes de registrar nuevamente, para evitar duplicados.':s.errorStatus===403?'Tu cuenta no tiene permisos para registrar incidentes en esta organización.':s.errorStatus===400?'No se pudo validar la solicitud. Revisa los campos y la categoría antes de intentarlo nuevamente.':s.errorStatus===409?'Hubo un cambio concurrente. Revisa los datos antes de enviar nuevamente.':s.errorStatus!==null?'No se pudo registrar el incidente. Revisa el listado antes de intentarlo nuevamente.':'';
    text('incident-form-notice',issue);$('incident-form-notice').hidden=!form||!issue;
    text('incident-save-status',this.saving?'Espera la confirmación. No vuelvas a enviar el formulario.':'');
    text('description-count',`${$('inc-description').value.length}/4000`);
    if(detail&&s.events.at(-1)?.revision>s.item.revision)text('detail-assessment','Hay cambios más recientes que este detalle. Pulsa Actualizar detalle para consultar la revisión actual.');
    this.changeView.render(s);
    this.assetsView.render(s);
    this.capabilitiesView.render(s);
    this.impactView.render(s);
    this.contextView.render(s);
    this.criticalityView.render(s);
    this.severityView.render(s);
    this.workflowView.render(s);
    this.riskView.render(s);
    this.closureView.render(s);
    this.executionView.render(s);
    this.evidenceView.render(s);
    this.aiView.render(s);
    this.callbacks.busyChanged();
    if(s.phase!==this.previousPhase&&['form','change','detail','error','list','executions'].includes(s.phase)&&!$('incident-workspace').hidden){window.scrollTo(0,0);$('incident-title').focus({preventScroll:true});}
    if(s.savedMessage && s.savedMessage!==this.previousSavedMessage && ['assets','capabilities','impact','context','criticality','severity'].includes(s.phase) && !$('incident-workspace').hidden){
      $('incident-result').tabIndex=-1;$('incident-result').focus();
    }
    this.previousSavedMessage=s.savedMessage;
    this.previousOrg=s.organization;this.previousPhase=s.phase;
  }
}

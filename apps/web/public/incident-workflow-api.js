import { isUuid } from './home.js';
import { validateSeverity } from './incident-severity-api.js';
// Navigation hints only. Every command is reauthorized and checked by the server.
export const workflowTargets={REGISTERED:['UnderEvaluation'],UNDER_EVALUATION:['InResponse','Discarded'],IN_RESPONSE:['UnderEvaluation','Resolved'],RESOLVED:['InResponse'],CLOSED:['UnderEvaluation'],DISCARDED:['UnderEvaluation']};
export const workflowStates={UnderEvaluation:'UNDER_EVALUATION',InResponse:'IN_RESPONSE',Resolved:'RESOLVED',Discarded:'DISCARDED'};
export const targetLabels={UnderEvaluation:'Pasar a evaluación',InResponse:'Pasar a respuesta',Resolved:'Registrar resolución',Discarded:'Descartar incidente'};
export const blockerLabels={current_closure_risk_acceptance_required:'Falta una aceptación vigente del riesgo residual por el administrador de la organización.',incident_not_resolved:'El incidente aún no está resuelto.',incident_resolution_required:'Falta registrar la resolución.',incident_classification_pending:'La clasificación está incompleta.',active_assigned_incident_writer_required:'Falta un responsable activo con permiso de escritura.',incident_has_active_execution:'Hay una ejecución activa que impide cerrar.',stale_incident_revision:'La revisión ya no admite otra escritura.'};
const revision=v=>Number.isSafeInteger(v)&&v>=1;
const nullableId=v=>v===null||isUuid(v);
export function validateWorkflowItem(item,o=item?.organizationId,i=item?.id){
 validateSeverity(item);
 if(!isUuid(o)||!isUuid(i)||item?.organizationId?.toLowerCase()!==o.toLowerCase()||item?.id?.toLowerCase()!==i.toLowerCase()||!Object.hasOwn(workflowTargets,item.status)||!(item.resolution===null||typeof item.resolution==='string'&&item.resolution.trim()&&item.resolution.length<=4000)||(['RESOLVED','CLOSED'].includes(item.status)&&!item.resolution))throw new Error('Invalid workflow snapshot');return item;
}
function counts(rows){return Array.isArray(rows)&&rows.length<=100&&new Set(rows.map(x=>x?.status)).size===rows.length&&rows.every(x=>typeof x?.status==='string'&&x.status.length>0&&x.status.length<=100&&Number.isSafeInteger(x.count)&&x.count>0);}
export function validateReadiness(v,base){
 const bools=['classificationComplete','hasResolution','assignedWriterActive','administrativeApprovalRequired','closureRequestCurrent','canCloseDirectly','canRequestClosure','canApproveClosure','selfApprovalDeclarationRequired','continuityAuthorized','requiresHumanReview','residualRiskEvaluated','fileIntegrityVerified'];
 const nums=['activeUnavailableFiles','historicalDependencyApprovals','dependencyRevocations'];
 if(!v||v.organizationId?.toLowerCase()!==base.organizationId.toLowerCase()||v.incidentId?.toLowerCase()!==base.id.toLowerCase()||v.incidentRevision!==base.revision||v.incidentStatus!==base.status||bools.some(k=>typeof v[k]!=='boolean')||nums.some(k=>!Number.isSafeInteger(v[k])||v[k]<0)||!Array.isArray(v.blockers)||v.blockers.length>100||v.blockers.some(x=>typeof x!=='string'||!x||x.length>200)||!['executions','tasks','evidence'].every(k=>counts(v[k]))||!nullableId(v.activeExecutionId)||!nullableId(v.activeSecurityHoldId)||!(v.activeExecutionId===null?v.activeExecutionRevision===null:revision(v.activeExecutionRevision))||typeof v.closureContextToken!=='string'||!v.closureContextToken||v.closureContextToken.length>1000||v.requiresHumanReview!==true||v.fileIntegrityVerified!==false||v.hasResolution!==!!base.resolution)throw new Error('Invalid closure readiness');
 const risk=v.riskReview;
 if(!risk||typeof risk.contextToken!=='string'||!risk.contextToken||risk.contextToken.length>1000||typeof risk.isCurrent!=='boolean'||typeof risk.acceptanceCurrent!=='boolean'||v.residualRiskEvaluated!==risk.isCurrent||risk.acceptanceCurrent!==(risk.isCurrent&&risk.latestReview?.acceptResidualRisk===true))throw new Error('Invalid risk state');
 if(risk.latestReview!==null){const x=risk.latestReview;if(!x||!isUuid(x.id)||x.incidentId?.toLowerCase()!==base.id.toLowerCase()||!revision(x.incidentRevision)||x.incidentRevision>base.revision||typeof x.acceptResidualRisk!=='boolean'||typeof x.assessment!=='string'||typeof x.reason!=='string'||typeof x.selfReview!=='boolean'||!isUuid(x.actorUserId)||typeof x.contextToken!=='string')throw new Error('Invalid risk snapshot');}
 if(v.closureReview!==null){const x=v.closureReview;if(!x||!isUuid(x.id)||!revision(x.requestedAtRevision)||x.requestedAtRevision>base.revision||!['Pending','Approved','Rejected','Invalidated'].includes(x.status)||!isUuid(x.requestedByUserId))throw new Error('Invalid closure request');}
 if(v.blockers.length&&[v.canCloseDirectly,v.canRequestClosure,v.canApproveClosure].some(Boolean)||risk.isCurrent&&risk.latestReview===null||v.classificationComplete!==(base.classificationStatus==='Classified'&&base.severityRuleVersion==='openirp-severity-v1'))throw new Error('Inconsistent readiness');
 return v;
}
export function validateWorkflowEvent(e){
 if(e.action!=='STATE_CHANGED')return e;const w=e.details?.workflow;
 const targets={...workflowTargets,RESOLVED:['InResponse','Closed']};const stored={...workflowStates,Closed:'CLOSED'};
 if(!w||!Object.hasOwn(targets,w.from)||!targets[w.from].some(t=>stored[t]===w.to)||e.status!==w.to)throw new Error('Invalid state history');return e;
}
export const workflowApi={
 async incidentWorkflow(o,i){return validateWorkflowItem(await this.incident(o,i),o,i);},
 async incidentWorkflowEdit(o,i){const ctx=await this.incidentChangeContext(o,i);validateWorkflowItem(ctx.incident,o,i);return ctx;},
 async incidentReadiness(o,i,base){validateWorkflowItem(base,o,i);return validateReadiness(await this.request(`/api/organizations/${o}/incidents/${i}/closure-readiness`),base);},
 async transitionIncident(o,i,base,fields){
  validateWorkflowItem(base,o,i);const target=fields.targetState;
  if(base.revision>=Number.MAX_SAFE_INTEGER||!workflowTargets[base.status].includes(target)||typeof fields.reason!=='string'||!fields.reason.trim()||fields.reason.length>2000)throw new Error('Invalid transition');
  if(target==='Resolved'&&(typeof fields.resolution!=='string'||!fields.resolution.trim()||fields.resolution.length>4000))throw new Error('Resolution required');
  const body={targetState:target,resolution:target==='Resolved'?fields.resolution.trim():null,reason:fields.reason.trim(),expectedRevision:base.revision};
  const item=validateWorkflowItem(await this.incidentCommand(`/api/organizations/${o}/incidents/${i}/state`,'PUT',body),o,i);
  const rank=x=>[null,'Low','Medium','High','Critical'].indexOf(x);
  if(item.revision!==base.revision+1||item.status!==workflowStates[target]||item.resolution!==body.resolution||rank(item.maximumSeverityReached)<rank(base.maximumSeverityReached))throw new Error('Unconfirmed transition');return item;
 }
};

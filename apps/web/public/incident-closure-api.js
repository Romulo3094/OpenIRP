import { isUuid } from './home.js';
import { validateRiskSnapshot } from './incident-risk-api.js';
import { validateWorkflowItem } from './incident-workflow-api.js';
const rev=v=>Number.isSafeInteger(v)&&v>=1;
const prose=(v,max)=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!v.includes('\0');
export const closureLabels={Pending:'Pendiente',Approved:'Aprobada',Rejected:'Rechazada',Invalidated:'Invalidada'};
export function validateClosureReview(c,maxRevision){
 if(!c||!isUuid(c.id)||!rev(c.requestedAtRevision)||c.requestedAtRevision>maxRevision||!isUuid(c.requestedByUserId)||!Object.hasOwn(closureLabels,c.status))throw new Error('Invalid closure review');
 if(c.status==='Pending'){if(c.decidedByUserId!==null||c.decisionRevision!==null||c.selfApproval!==null||c.selfApprovalJustification!==null)throw new Error('Invalid pending request');}
 else if(!isUuid(c.decidedByUserId)||!rev(c.decisionRevision)||c.decisionRevision<=c.requestedAtRevision||c.decisionRevision>maxRevision||typeof c.selfApproval!=='boolean'||(c.selfApproval?(c.status!=='Approved'||c.decidedByUserId.toLowerCase()!==c.requestedByUserId.toLowerCase()||!prose(c.selfApprovalJustification,2000)):c.selfApprovalJustification!==null))throw new Error('Invalid closure decision');return c;
}
const sameReview=(a,b)=>a===null?b===null:b!==null&&['id','requestedAtRevision','requestedByUserId','status','decidedByUserId','decisionRevision','selfApproval','selfApprovalJustification'].every(k=>a[k]===b[k]);
export function validateClosureSnapshot(item,r,o=item?.organizationId,i=item?.id){
 validateRiskSnapshot(item,r,o,i);if(item.closureReview!==null)validateClosureReview(item.closureReview,item.revision);
 if(!sameReview(item.closureReview,r.closureReview))throw new Error('Mixed closure snapshot');
 const current=item.status==='RESOLVED'&&item.closureReview?.status==='Pending'&&item.closureReview.requestedAtRevision===item.revision;
 if(r.closureRequestCurrent!==current||r.selfApprovalDeclarationRequired&&!r.canApproveClosure||r.canCloseDirectly&&(r.administrativeApprovalRequired||!r.riskReview.acceptanceCurrent)||r.canRequestClosure&&(!r.administrativeApprovalRequired||current||!r.riskReview.acceptanceCurrent)||r.canApproveClosure&&(!r.administrativeApprovalRequired||!current||!r.riskReview.acceptanceCurrent))throw new Error('Invalid closure eligibility');
 return {item,readiness:r};
}
export const closureOptions=(item,r)=>({direct:item.status==='RESOLVED'&&r.canCloseDirectly,request:item.status==='RESOLVED'&&r.canRequestClosure,decide:item.status==='RESOLVED'&&r.closureRequestCurrent});
export function validateClosureEvent(e){
 if(!['CLOSURE_REQUESTED','CLOSURE_APPROVED','CLOSURE_REJECTED'].includes(e.action))return e;const c=validateClosureReview(e.closureReview,e.revision);
 if(e.action==='CLOSURE_REQUESTED'?(c.status!=='Pending'||c.requestedAtRevision!==e.revision||e.status!=='RESOLVED'||c.requestedByUserId!==e.actorUserId):(c.status!==(e.action==='CLOSURE_APPROVED'?'Approved':'Rejected')||c.decisionRevision!==e.revision||c.decidedByUserId!==e.actorUserId||e.status!==(e.action==='CLOSURE_APPROVED'?'CLOSED':'RESOLVED')))throw new Error('Invalid closure event');return e;
}
export const closureApi={
 async incidentClosureSnapshot(o,i,editing=false){const s=await this.incidentRiskSnapshot(o,i,editing);return validateClosureSnapshot(s.item,s.readiness,o,i);},
 async submitIncidentClosure(o,i,base,r,mode,f){
  validateClosureSnapshot(base,r,o,i);const available=closureOptions(base,r);
  if(!Object.hasOwn(available,mode)||!available[mode]||base.revision>=Number.MAX_SAFE_INTEGER||!prose(f.reason,2000))throw new Error('Invalid closure command');
  let suffix,method='PUT',body={reason:f.reason.trim(),expectedRevision:base.revision,expectedClosureContext:r.closureContextToken};let expectedSelf=false;
  if(mode==='direct'){suffix='/state';body={...body,targetState:'Closed',resolution:null};}
  else if(mode==='request'){suffix='/closure-requests';method='POST';}
  else{
   if(typeof f.approve!=='boolean'||f.approve&&!r.canApproveClosure)throw new Error('Explicit eligible closure decision required');
   expectedSelf=f.approve&&r.selfApprovalDeclarationRequired;
   if(expectedSelf&&(f.selfApproval!==true||!prose(f.selfApprovalJustification,2000)))throw new Error('Explicit self approval required');
   suffix=`/closure-requests/${r.closureReview.id}`;body={...body,approve:f.approve,selfApproval:expectedSelf,selfApprovalJustification:expectedSelf?f.selfApprovalJustification.trim():null};
  }
  const result=validateWorkflowItem(await this.incidentCommand(`/api/organizations/${o}/incidents/${i}${suffix}`,method,body),o,i);
  if(result.revision!==base.revision+1||result.status!==((mode==='direct'||mode==='decide'&&f.approve)?'CLOSED':'RESOLVED')||['resolution','severity','maximumSeverityReached','severityRuleVersion','severityAssessedAtRevision'].some(k=>result[k]!==base[k]))throw new Error('Unconfirmed closure receipt');
  if(mode==='request'){const c=validateClosureReview(result.closureReview,result.revision);if(c.id===base.closureReview?.id||c.status!=='Pending'||c.requestedAtRevision!==result.revision)throw new Error('Unconfirmed closure request');}
  if(mode==='decide'){const c=validateClosureReview(result.closureReview,result.revision),b=r.closureReview;if(c.id!==b.id||c.requestedAtRevision!==b.requestedAtRevision||c.requestedByUserId!==b.requestedByUserId||c.status!==(f.approve?'Approved':'Rejected')||c.decisionRevision!==result.revision||c.selfApproval!==expectedSelf||c.selfApprovalJustification!==body.selfApprovalJustification||f.approve&&!expectedSelf&&c.decidedByUserId.toLowerCase()===c.requestedByUserId.toLowerCase())throw new Error('Unconfirmed closure decision');}
  return result;
 }
};

import { isUuid } from './home.js';
import { validateWorkflowItem,validateReadiness } from './incident-workflow-api.js';
const revision=v=>Number.isSafeInteger(v)&&v>=1;
const token=v=>typeof v==='string'&&v.length>0&&v.length<=1000;
const prose=(v,max)=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!v.includes('\0');
export function validateRiskReview(v,incident,maxRevision=Number.MAX_SAFE_INTEGER){
 if(!v||!isUuid(v.id)||v.incidentId?.toLowerCase()!==incident.toLowerCase()||!revision(v.incidentRevision)||v.incidentRevision>maxRevision||!isUuid(v.actorUserId)||!isUuid(v.correlationId)||!token(v.contextToken)||typeof v.acceptResidualRisk!=='boolean'||!prose(v.assessment,4000)||!prose(v.reason,2000)||typeof v.selfReview!=='boolean'||!(v.selfReview?prose(v.selfReviewJustification,2000):v.selfReviewJustification===null)||!Number.isFinite(Date.parse(v.occurredAt)))throw new Error('Invalid residual risk review');return v;
}
export function validateRiskSnapshot(item,readiness,o=item?.organizationId,i=item?.id){
 validateWorkflowItem(item,o,i);validateReadiness(readiness,item);
 const risk=readiness.riskReview;if(risk.latestReview)validateRiskReview(risk.latestReview,i,item.revision);
 if(risk.isCurrent&&(item.status!=='RESOLVED'||risk.latestReview?.contextToken!==risk.contextToken))throw new Error('Invalid current risk review');
 return {item,readiness};
}
export const riskApi={
 async incidentRiskSnapshot(o,i,editing=false){
  const item=editing?(await this.incidentWorkflowEdit(o,i)).incident:await this.incidentWorkflow(o,i);
  const readiness=await this.incidentReadiness(o,i,item);return validateRiskSnapshot(item,readiness,o,i);
 },
 async incidentRiskHistory(o,i,after=0,maxRevision=Number.MAX_SAFE_INTEGER){
  if(!isUuid(o)||!isUuid(i)||!Number.isSafeInteger(after)||after<0||!revision(maxRevision)||after>maxRevision)throw new Error('Invalid risk history scope');
  const rows=await this.request(`/api/organizations/${o}/incidents/${i}/closure-risk-reviews?afterRevision=${after}&limit=50`);
  if(!Array.isArray(rows)||rows.length>50)throw new Error('Invalid risk history');let last=after;const ids=new Set();
  for(const row of rows){validateRiskReview(row,i,maxRevision);if(row.incidentRevision<=last||ids.has(row.id))throw new Error('Invalid risk cursor');last=row.incidentRevision;ids.add(row.id);}
  return {items:rows,nextAfterRevision:rows.length===50?last:null};
 },
 async reviewIncidentRisk(o,i,base,readiness,fields){
  validateRiskSnapshot(base,readiness,o,i);
  if(base.revision>=Number.MAX_SAFE_INTEGER||base.status!=='RESOLVED'||!readiness.classificationComplete||typeof fields.acceptResidualRisk!=='boolean'||typeof fields.selfReview!=='boolean'||!prose(fields.assessment,4000)||!prose(fields.reason,2000)||fields.selfReview&&!prose(fields.selfReviewJustification,2000))throw new Error('Invalid risk command');
  const body={acceptResidualRisk:fields.acceptResidualRisk,assessment:fields.assessment.trim(),reason:fields.reason.trim(),selfReview:fields.selfReview,selfReviewJustification:fields.selfReview?fields.selfReviewJustification.trim():null,expectedIncidentRevision:base.revision,expectedClosureContext:readiness.closureContextToken};
  const review=validateRiskReview(await this.incidentCommand(`/api/organizations/${o}/incidents/${i}/closure-risk-reviews`,'POST',body),i,base.revision+1);
  if(review.incidentRevision!==base.revision+1||review.acceptResidualRisk!==body.acceptResidualRisk||review.assessment!==body.assessment||review.reason!==body.reason||review.selfReview!==body.selfReview||review.selfReviewJustification!==body.selfReviewJustification||review.id===readiness.riskReview.latestReview?.id)throw new Error('Unconfirmed risk review');return review;
 }
};

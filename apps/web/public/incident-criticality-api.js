export const criticalityLabels={NotApplicable:'No aplica',Low:'Baja',Medium:'Media',High:'Alta'};
export const knownCriticality=v=>v===null||['NotApplicable','Low','Medium','High'].includes(v);
const revision=v=>Number.isSafeInteger(v)&&v>=2;
export function validateCriticality(item){
 if(!item||!knownCriticality(item.assessedCriticality)||typeof item.isCriticalityAssessmentComplete!=='boolean'||item.isCriticalityAssessmentComplete!==(item.assessedCriticality!==null)||!(item.criticalityAssessedAtRevision===null?item.assessedCriticality===null:revision(item.criticalityAssessedAtRevision)&&item.criticalityAssessedAtRevision<=item.revision))throw new Error('Invalid criticality snapshot');return item;
}
export function validateCriticalityEvent(e){
 const d=e?.details?.criticalityAssessment;
 if(!e||!knownCriticality(e.assessedCriticality)||e.criticalityAssessedAtRevision!==e.revision||!revision(e.revision)||!d||d.value!==e.assessedCriticality||d.assessmentRevision!==e.revision||!knownCriticality(d.previousAssessmentValue)||!(d.previousAssessmentValue===null?d.previousAssessmentRevision===null:revision(d.previousAssessmentRevision)&&d.previousAssessmentRevision<e.revision)||d.source!=='IncidentAssetReports'||!Number.isSafeInteger(d.assetCount)||d.assetCount<0||!Number.isSafeInteger(d.unknownReportedCriticalityCount)||d.unknownReportedCriticalityCount<0||d.unknownReportedCriticalityCount>d.assetCount||![null,'Low','Medium','High'].includes(d.highestReportedCriticality)||!Number.isSafeInteger(d.assetContextRevision)||d.assetContextRevision<0||d.assetContextRevision>=e.revision||d.sourceDigestVersion!==1||typeof d.sourceDigestSha256!=='string'||!/^[0-9A-F]{64}$/i.test(d.sourceDigestSha256)||!(d.reevaluationJustification===null||typeof d.reevaluationJustification==='string'&&d.reevaluationJustification.length<=2000))throw new Error('Invalid criticality history');return e;
}
export const criticalityText=item=>item.assessedCriticality!==null?criticalityLabels[item.assessedCriticality]:item.criticalityAssessedAtRevision!==null?'Desconocida registrada':'Sin evaluación vigente';

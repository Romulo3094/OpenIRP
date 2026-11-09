import { impactLabels,knownImpact,validateImpact } from './incident-impact-api.js';
import { contextLabels,knownContext,validateContext } from './incident-context-api.js';
import { criticalityLabels,knownCriticality,validateCriticality } from './incident-criticality-api.js';
import { severityLabels } from './home.js';
export const classificationLabels={NotEvaluated:'Sin evaluar',Pending:'Pendiente',Classified:'Clasificada'};
export const ruleLabels={INCOMPLETE_INPUTS:'Entradas incompletas',R1_CRITICAL:'R1 · Crítica',R2_HIGH:'R2 · Alta',R3_MEDIUM:'R3 · Media',R4_LOW:'R4 · Baja'};
const levels=[null,'Low','Medium','High','Critical'];
const validLevel=v=>levels.includes(v),rank=v=>levels.indexOf(v);
const revision=v=>Number.isSafeInteger(v)&&v>=1;
export function validateSeverity(item){
 validateImpact(item);validateContext(item);validateCriticality(item);
 if(!validLevel(item.severity)||!validLevel(item.maximumSeverityReached)||!Object.keys(classificationLabels).includes(item.classificationStatus))throw new Error('Invalid classification');
 if(item.severityRuleVersion===null){if(item.classificationStatus!=='NotEvaluated'||item.severityAssessedAtRevision!==null||item.severity!==null||item.maximumSeverityReached!==null)throw new Error('Invalid legacy classification');}
 else if(typeof item.severityRuleVersion!=='string'||!item.severityRuleVersion||item.severityRuleVersion.length>100||!revision(item.severityAssessedAtRevision)||item.severityAssessedAtRevision>item.revision||item.classificationStatus!==(item.severity===null?'Pending':'Classified')||rank(item.maximumSeverityReached)<rank(item.severity))throw new Error('Invalid classified snapshot');
 if(item.severity!==null&&!(item.isImpactAssessmentComplete&&item.isContextAssessmentComplete&&item.isCriticalityAssessmentComplete))throw new Error('Classified with incomplete inputs');
 return item;
}
export function classificationInputs(c){return [
 ['Confidencialidad',c.confidentiality===null?'Desconocida':impactLabels[c.confidentiality]],
 ['Integridad',c.integrity===null?'Desconocida':impactLabels[c.integrity]],
 ['Disponibilidad',c.availability===null?'Desconocida':impactLabels[c.availability]],
 ['Criticidad',c.criticality===null?'Sin evaluación vigente':criticalityLabels[c.criticality]],
 ['Alcance',c.scope===null?'Desconocido':contextLabels.scope[c.scope]],
 ['Impacto operativo',c.operationalImpact===null?'Desconocido':contextLabels.operationalImpact[c.operationalImpact]]];}
export const currentInputs=item=>classificationInputs({confidentiality:item.confidentialityImpact,integrity:item.integrityImpact,availability:item.availabilityImpact,criticality:item.assessedCriticality,scope:item.scope,operationalImpact:item.operationalImpact});
export function validateClassificationEvent(e){
 const c=e?.details?.classification;if(c===undefined){if(e?.action==='SEVERITY_ASSESSED')throw new Error('Missing classification evidence');return e;}
 const inputs=c?.inputs;
 if(!c||!inputs||!knownImpact(inputs.confidentiality)||!knownImpact(inputs.integrity)||!knownImpact(inputs.availability)||!knownCriticality(inputs.criticality)||!knownContext('scope',inputs.scope)||!knownContext('operationalImpact',inputs.operationalImpact)||typeof c.ruleVersion!=='string'||!c.ruleVersion||c.ruleVersion.length>100||!['Pending','Classified'].includes(c.classificationStatus)||typeof c.matchedRule!=='string'||!c.matchedRule||c.matchedRule.length>100||!validLevel(c.severity)||!validLevel(c.previousMaximum)||!validLevel(c.maximumSeverityReached)||rank(c.maximumSeverityReached)<rank(c.previousMaximum)||rank(c.maximumSeverityReached)<rank(c.severity)||c.classificationStatus!==(c.severity===null?'Pending':'Classified')||c.assessedAtRevision!==e.revision||e.severityAssessedAtRevision!==e.revision||c.ruleVersion!==e.severityRuleVersion||c.severity!==e.severity||c.maximumSeverityReached!==e.maximumSeverityReached||!(c.criticalityAssessedAtRevision===null||Number.isSafeInteger(c.criticalityAssessedAtRevision)&&c.criticalityAssessedAtRevision>=2&&c.criticalityAssessedAtRevision<=e.revision))throw new Error('Invalid classification evidence');return e;
}
export const severityText=item=>item.severity===null?classificationLabels[item.classificationStatus]:severityLabels[item.severity];

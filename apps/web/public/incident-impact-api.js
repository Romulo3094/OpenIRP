export const impactLabels={None:'Sin impacto constatado',Low:'Bajo',Medium:'Medio',High:'Alto'};
export const impactFields={confidentialityImpact:'Confidencialidad',integrityImpact:'Integridad',availabilityImpact:'Disponibilidad'};
export const knownImpact=value=>value===null||['None','Low','Medium','High'].includes(value);
export function validateImpact(item){
 if(!item||Object.keys(impactFields).some(field=>!knownImpact(item[field]))||typeof item.isImpactAssessmentComplete!=='boolean'||item.isImpactAssessmentComplete!==Object.keys(impactFields).every(field=>item[field]!==null))throw new Error('Invalid CIA assessment');return item;
}

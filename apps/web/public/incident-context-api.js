export const contextLabels={scope:{Single:'Un elemento afectado',Multiple:'Varios elementos afectados',OrganizationWide:'Toda la organización'},operationalImpact:{None:'Sin impacto operativo constatado',Degraded:'Operación degradada',MajorInterruption:'Interrupción mayor',CriticalInterruption:'Interrupción crítica'}};
export const contextFields={scope:'Alcance',operationalImpact:'Impacto operativo'};
export const knownContext=(field,value)=>value===null||typeof value==='string'&&Object.keys(contextLabels[field]??{}).includes(value);
export function validateContext(item){
 if(!item||Object.keys(contextFields).some(field=>!knownContext(field,item[field]))||typeof item.isContextAssessmentComplete!=='boolean'||item.isContextAssessmentComplete!==Object.keys(contextFields).every(field=>item[field]!==null))throw new Error('Invalid operational context');return item;
}

import { isUuid } from './home.js';
export const availabilityLabels={Unknown:'Desconocida',Available:'Disponible',Unavailable:'No disponible'};
export const capabilitySources={Undeclared:'Sin declaración organizacional',OrganizationProfile:'Perfil organizacional',IncidentAssessment:'Evaluación del incidente',InactiveCatalog:'Catálogo inactivo'};
const known=v=>['Unknown','Available','Unavailable'].includes(v);
const revision=(v,min=1)=>Number.isSafeInteger(v)&&v>=min&&v<Number.MAX_SAFE_INTEGER;
const nullableText=(v,max)=>v===null||typeof v==='string'&&v.length<=max;
const scope=(o,i)=>{if(!isUuid(o)||!isUuid(i))throw new Error('Invalid capability scope');};
export function validateCapability(c,incidentRevision){
 if(!c||!isUuid(c.capabilityId)||typeof c.code!=='string'||!c.code||typeof c.name!=='string'||!c.name||typeof c.isActive!=='boolean'||!revision(c.catalogRevision)||!known(c.organizationAvailability)||!revision(c.organizationCapabilityRevision,0)||!nullableText(c.organizationNotes,2000)||!(c.overrideAvailability===null||known(c.overrideAvailability))||!known(c.effectiveAvailability)||!Object.keys(capabilitySources).includes(c.source)||!nullableText(c.limitations,2000)||!nullableText(c.reason,2000))throw new Error('Invalid capability');
 const assessed=c.assessmentId!==null;
 if(assessed?(!isUuid(c.assessmentId)||!revision(c.assessedAtRevision,2)||c.assessedAtRevision>incidentRevision||typeof c.reason!=='string'||!c.reason.trim()):c.assessedAtRevision!==null||c.overrideAvailability!==null||c.limitations!==null||c.reason!==null)throw new Error('Invalid assessment');
 if(c.organizationCapabilityRevision===0&&(c.organizationAvailability!=='Unknown'||c.organizationNotes!==null))throw new Error('Invalid undeclared profile');
 const source=!c.isActive?'InactiveCatalog':c.overrideAvailability!==null?'IncidentAssessment':c.organizationCapabilityRevision>0?'OrganizationProfile':'Undeclared';
 const effective=!c.isActive?'Unknown':c.overrideAvailability??c.organizationAvailability;
 if(c.source!==source||c.effectiveAvailability!==effective)throw new Error('Inconsistent capability source');return c;
}
export const capabilityApi={
 async incidentCapabilities(o,i,skip=0){
  scope(o,i);if(!Number.isSafeInteger(skip)||skip<0||skip>1000000)throw new Error('Invalid capability cursor');
  const p=await this.request(`/api/organizations/${o}/incidents/${i}/capabilities?skip=${skip}&limit=50`);
  if(!p||!revision(p.incidentRevision)||!Array.isArray(p.items)||p.items.length>50||!(p.nextSkip===null||Number.isSafeInteger(p.nextSkip)&&p.nextSkip===skip+50&&p.nextSkip<=1000000))throw new Error('Invalid capability page');
  p.items.forEach(c=>validateCapability(c,p.incidentRevision));if(new Set(p.items.map(c=>c.capabilityId)).size!==p.items.length)throw new Error('Duplicate capability');return p;
 },
 async assessIncidentCapability(o,i,expectedRevision,base,f){
  scope(o,i);if(!revision(expectedRevision)||!isUuid(base?.capabilityId)||!revision(base.catalogRevision)||!revision(base.organizationCapabilityRevision,0)||!(f.availability===null||known(f.availability))||!nullableText(f.limitations,2000)||typeof f.reason!=='string'||!f.reason.trim()||f.reason.length>2000||!base.isActive&&f.availability!==null)throw new Error('Invalid capability assessment');
  const body={availability:f.availability,limitations:f.limitations?.trim()||null,reason:f.reason.trim(),expectedRevision,expectedOrganizationCapabilityRevision:base.organizationCapabilityRevision,expectedCatalogRevision:base.catalogRevision};
  const result=await this.incidentCommand(`/api/organizations/${o}/incidents/${i}/capabilities/${base.capabilityId}`,'PUT',body);
  if(!result||result.incidentRevision!==expectedRevision+1)throw new Error('Unconfirmed assessment revision');validateCapability(result.capability,result.incidentRevision);
  if(result.capability.capabilityId.toLowerCase()!==base.capabilityId.toLowerCase()||result.capability.assessedAtRevision!==result.incidentRevision||result.capability.catalogRevision!==base.catalogRevision||result.capability.organizationCapabilityRevision!==base.organizationCapabilityRevision||result.capability.overrideAvailability!==body.availability||result.capability.limitations!==body.limitations||result.capability.reason!==body.reason)throw new Error('Unconfirmed assessment context');return result;
 }
};

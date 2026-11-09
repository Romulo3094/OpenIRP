import { isUuid } from './home.js';
export const assetKinds={Server:'Servidor',Workstation:'Estación de trabajo',CloudService:'Servicio en la nube',Account:'Cuenta',Application:'Aplicación',NetworkDevice:'Dispositivo de red',CriticalService:'Servicio crítico',Other:'Otro'};
export const criticalities={Low:'Baja',Medium:'Media',High:'Alta'};
const scope=(o,i)=>{if(!isUuid(o)||!isUuid(i))throw new Error('Invalid asset scope');};
const revision=r=>Number.isSafeInteger(r)&&r>0&&r<Number.MAX_SAFE_INTEGER;
function page(p,skip){if(!p||!Array.isArray(p.items)||p.items.length>50||!(p.nextSkip===null||Number.isSafeInteger(p.nextSkip)&&p.nextSkip===skip+50&&p.nextSkip<=1000000))throw new Error('Invalid asset page');return p;}
function query(skip){if(!Number.isInteger(skip)||skip<0||skip>1000000)throw new Error('Invalid asset cursor');}
function observation(a,i){
 if(!a||!isUuid(a.id)||a.incidentId?.toLowerCase()!==i.toLowerCase()||!(a.assetId===null||isUuid(a.assetId))||typeof a.reportedName!=='string'||!a.reportedName.trim()||!Object.hasOwn(assetKinds,a.reportedType)||!(a.reportedContext===null||typeof a.reportedContext==='string')||!(a.reportedCriticality===null||Object.hasOwn(criticalities,a.reportedCriticality))||!revision(a.reportedAtRevision)||!(a.assetId===null?a.linkedAtRevision===null:revision(a.linkedAtRevision)&&a.linkedAtRevision>=a.reportedAtRevision)||!Number.isFinite(Date.parse(a.createdAt)))throw new Error('Invalid asset observation');return a;
}
export const assetApi={
 async incidentAssets(o,i,skip=0){scope(o,i);query(skip);const p=page(await this.request(`/api/organizations/${o}/incidents/${i}/assets?skip=${skip}&limit=50`),skip);p.items.forEach(a=>observation(a,i));if(new Set(p.items.map(a=>a.id)).size!==p.items.length)throw new Error('Duplicate observation');return p;},
 async inventoryAssets(o,skip=0){if(!isUuid(o))throw new Error('Invalid organization');query(skip);const p=page(await this.request(`/api/organizations/${o}/assets?skip=${skip}&limit=50`),skip);
  if(p.items.some(a=>!isUuid(a?.id)||a.organizationId?.toLowerCase()!==o.toLowerCase()||typeof a.name!=='string'||!Object.hasOwn(assetKinds,a.kind)||!Object.hasOwn(criticalities,a.criticality)||!['Active','Retired'].includes(a.status)||!revision(a.revision))||new Set(p.items.map(a=>a.id)).size!==p.items.length)throw new Error('Invalid inventory response');return p;},
 async changeIncidentAsset(o,i,expectedRevision,mode,f){
  scope(o,i);if(!revision(expectedRevision)||!['report','attach','link','evaluate'].includes(mode)||typeof f.reason!=='string'||!f.reason.trim()||f.reason.length>2000)throw new Error('Invalid asset command');
  let body={reason:f.reason.trim(),expectedRevision},suffix,method='POST';
  if(mode==='report'){
   if(typeof f.reportedName!=='string'||!f.reportedName.trim()||f.reportedName.length>200||!Object.hasOwn(assetKinds,f.reportedType)||!(f.reportedCriticality===null||Object.hasOwn(criticalities,f.reportedCriticality)))throw new Error('Invalid observation');
   body={...body,reportedName:f.reportedName.trim(),reportedType:f.reportedType,reportedCriticality:f.reportedCriticality};suffix='/assets/reported';
  }else if(mode==='evaluate'){body={...body,targetState:'UnderEvaluation',resolution:null};suffix='/state';method='PUT';}
  else {if(!isUuid(f.assetId))throw new Error('Select inventory asset');body.assetId=f.assetId;if(mode==='link'){if(!isUuid(f.association))throw new Error('Invalid association');suffix=`/assets/${f.association}/link`;method='PUT';}else suffix='/assets/from-inventory';}
  if(['report','attach'].includes(mode)){if(!(f.reportedContext===null||typeof f.reportedContext==='string'&&f.reportedContext.length<=2000))throw new Error('Invalid observation context');body.reportedContext=f.reportedContext;}
  const result=await this.incidentCommand(`/api/organizations/${o}/incidents/${i}${suffix}`,method,body);
  if(mode==='evaluate'){if(result?.id?.toLowerCase()!==i.toLowerCase()||result.organizationId?.toLowerCase()!==o.toLowerCase()||result.revision!==expectedRevision+1||result.status!=='UNDER_EVALUATION')throw new Error('Unconfirmed evaluation');}
  else {observation(result?.asset,i);if(result.incidentRevision!==expectedRevision+1||(mode==='link'?result.asset.id!==f.association||result.asset.assetId!==f.assetId||result.asset.linkedAtRevision!==result.incidentRevision:result.asset.reportedAtRevision!==result.incidentRevision)||(mode==='attach'&&result.asset.assetId!==f.assetId)||(mode==='report'&&result.asset.assetId!==null))throw new Error('Unconfirmed asset change');}
  return result;
 }
};

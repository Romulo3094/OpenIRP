import { validStepControls } from './playbook-controls.js';
import { isUuid } from './home.js';

const invalid=()=>{throw new Error('Invalid published playbook response');};
const integer=n=>Number.isSafeInteger(n)&&n>0;
const unique=items=>new Set(items.map(x=>x.id.toLowerCase())).size===items.length;
export function scopePath(organization,source){
  if(!isUuid(organization)||!['private','public'].includes(source))throw new Error('Invalid catalog scope');
  return source==='public'?'/api/playbooks/public':`/api/organizations/${organization}/playbooks/published`;
}
export function validatePlaybookSummary(p,organization,source,published=true){
  if(!p||!isUuid(p.id)||!isUuid(p.categoryId)||(!isUuid(p.currentPublishedVersionId)&&(published||p.currentPublishedVersionId!==null))||!integer(p.revision)||typeof p.title!=='string'||!p.title.trim()||p.title.length>200||
    (source==='public'?(p.organizationId!==null||p.visibility!=='PUBLIC'):(p.organizationId?.toLowerCase()!==organization.toLowerCase()||p.visibility!=='PRIVATE')))invalid();
}
export function validatePage(data,organization,source,skip){
  scopePath(organization,source);
  if(!data||!Array.isArray(data.items)||data.items.length>50||!(data.nextSkip===null||(data.nextSkip===skip+50&&data.items.length===50&&data.nextSkip<=1000000)))invalid();
  data.items.forEach(p=>validatePlaybookSummary(p,organization,source));if(!unique(data.items))invalid();return data;
}
export function validateCurrent(data,organization,source,id){
  scopePath(organization,source);validatePlaybookSummary(data?.playbook,organization,source);
  if(data.playbook.id.toLowerCase()!==id.toLowerCase()||!isUuid(data.versionId)||data.versionId.toLowerCase()!==data.playbook.currentPublishedVersionId.toLowerCase()||data.status!=='PUBLISHED'||!integer(data.versionNumber)||!Number.isFinite(Date.parse(data.publishedAt))||typeof data.objective!=='string'||typeof data.instructions!=='string')invalid();
  return validateVersionGraph(data);
}
export function validateVersionGraph(data){
  if(!Array.isArray(data.steps)||data.steps.length>100||!Array.isArray(data.dependencies)||data.dependencies.length>500||!Array.isArray(data.requirements)||data.requirements.length>300)invalid();
  for(const s of data.steps)if(!isUuid(s.id)||typeof s.code!=='string'||typeof s.phase!=='string'||typeof s.instructions!=='string'||!integer(s.position)||['isRequired','requiresApproval','requiresEvidence'].some(k=>typeof s[k]!=='boolean')||(s.controls!==undefined&&!validStepControls(s.controls)))invalid();
  if(!unique(data.steps)||new Set(data.steps.map(s=>s.code)).size!==data.steps.length||new Set(data.steps.map(s=>s.position)).size!==data.steps.length)invalid();
  const ids=new Set(data.steps.map(s=>s.id.toLowerCase()));
  for(const d of data.dependencies)if(!isUuid(d.id)||!isUuid(d.predecessorId)||!isUuid(d.successorId)||!ids.has(d.predecessorId.toLowerCase())||!ids.has(d.successorId.toLowerCase())||d.predecessorId===d.successorId)invalid();
  for(const q of data.requirements)if(!isUuid(q.id)||!isUuid(q.capabilityId)||!['Required','Recommended'].includes(q.level)||(q.stepId!==null&&(!isUuid(q.stepId)||!ids.has(q.stepId.toLowerCase()))))invalid();
  if(!unique(data.dependencies)||!unique(data.requirements))invalid();return data;
}
export class PlaybookCatalog {
  constructor(api,render,expired){this.api=api;this.render=render;this.expired=expired;this.generation=0;this.allowed=new Set();this.clear();}
  emit(){this.render(this.state);}
  clear(){this.generation++;this.allowed.clear();this.state={organization:'',source:'private',phase:'idle',items:[],detail:null,skip:0,nextSkip:null};this.emit();}
  setOrganizations(orgs){this.allowed=new Set(orgs.map(o=>o.id));if(this.state.organization&&!this.allowed.has(this.state.organization))this.setOrganization('');}
  setOrganization(id){if(id&&!this.allowed.has(id))id='';if(id===this.state.organization)return;this.generation++;this.state={...this.state,organization:id,phase:'idle',items:[],detail:null,skip:0,nextSkip:null};this.emit();}
  deactivate(){this.generation++;this.state={...this.state,phase:'idle',items:[],detail:null,nextSkip:null};this.emit();}
  async list(skip=0,source=this.state.source){
    if(!this.state.organization||!this.allowed.has(this.state.organization))return;
    if(!Number.isSafeInteger(skip)||skip<0||skip>1000000)throw new Error('Invalid page');
    const organization=this.state.organization,path=scopePath(organization,source),generation=++this.generation;
    this.state={...this.state,source,skip,phase:'loading',items:[],detail:null,nextSkip:null};this.emit();
    try{const page=validatePage(await this.api.request(`${path}?skip=${skip}&limit=50`),organization,source,skip);if(generation!==this.generation)return;this.state={...this.state,...page,phase:'ready'};this.emit();}
    catch(error){this.fail(error,generation);}
  }
  async open(id){
    if(this.state.phase!=='ready'||!this.state.items.some(p=>p.id===id))return;
    const {organization,source}=this.state,path=scopePath(organization,source).replace(/\/published$/,''),generation=++this.generation;
    this.state={...this.state,phase:'loading-detail',detail:null};this.emit();
    try{const detail=validateCurrent(await this.api.request(`${path}/${id}/current`),organization,source,id);if(generation!==this.generation)return;this.state={...this.state,phase:'detail',detail,items:[],nextSkip:null};this.emit();}
    catch(error){this.fail(error,generation);}
  }
  fail(error,generation){if(generation!==this.generation)return;this.state={...this.state,phase:'error',errorStatus:error?.status,items:[],detail:null,nextSkip:null};this.emit();if(error?.status===401)this.expired();}
}

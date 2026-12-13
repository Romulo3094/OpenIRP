import { aiMethods } from './incident-ai.js';
import { evidenceMethods } from './incident-evidence.js';
import { executionControlMethods } from './execution-controls.js';
import { executionTaskMethods } from './incident-execution-tasks.js';
import { executionMethods } from './incident-executions.js';
import { closureMethods } from './incident-closure.js';
import { riskMethods } from './incident-risk.js';
import { workflowMethods } from './incident-workflow.js';
import { severityMethods } from './incident-severity.js';
import { criticalityMethods } from './incident-criticality.js';
import { contextMethods } from './incident-context.js';
import { impactMethods } from './incident-impact.js';
import { capabilityMethods } from './incident-capabilities.js';
import { assetMethods } from './incident-assets.js';
import { isUuid, incidentPageSizes } from './home.js';

// Each tenant/navigation generation owns its replies. No credential or draft persistence.
export class IncidentController {
  #generation = 0;
  #allowed = new Set();
  constructor(api, render, expired, saved = () => {}) { this.api=api; this.render=render; this.expired=expired; this.saved=saved; this.listLimit=incidentPageSizes[0]; this.state=this.empty(); }
  empty(organization='') { return { organization, phase:'idle', items:[], skip:0, nextSkip:null, item:null, events:[], nextAfterRevision:null, historyLoading:false, historyError:null, categories:[], categoryNextSkip:null, catalogLoading:false, catalogError:null, errorStatus:null, uncertain:false, created:false, savedMessage:'', changeMode:null, editBase:null, latest:null, conflict:false, candidates:[], candidateNextSkip:null, candidateLoading:false, candidateError:null, latestLoading:false, latestError:null, assets:[],assetsNext:null,assetsLoading:false,assetsError:null,assetMode:null,assetAssociation:null,inventory:[],inventoryNext:null,inventoryLoading:false,inventoryError:null,capabilities:[],capabilityLocations:{},capabilitiesNext:null,capabilitiesLoading:false,capabilitiesError:null,capabilitiesChanged:false,capabilityBase:null,capabilityEditSkip:null,capabilityLatest:null,impactEditing:false,contextEditing:false,criticalityEditing:false,severityEditing:false,workflowEditing:false,readiness:null,latestReadiness:null,closureMode:null,closureBaseReadiness:null,riskEditing:false,riskBaseReadiness:null,riskHistory:[],riskNext:null,riskHistoryLoading:false,riskHistoryError:null }; }
  emit(patch) { this.state={...this.state,...patch}; this.render(this.state); }
  clear() { this.#generation++; this.#allowed.clear(); this.listLimit=incidentPageSizes[0]; this.state=this.empty(); this.render(this.state); }
  async setListPageSize(limit) {
    if(!incidentPageSizes.includes(limit))throw new Error('Invalid page size');
    if(!this.state.organization||this.state.phase.startsWith('saving'))return;
    this.listLimit=limit;return this.list();
  }
  setOrganizations(rows) { this.#allowed=new Set(rows.map(o=>o.id)); if(this.state.organization && !this.#allowed.has(this.state.organization)) this.setOrganization(''); }
  setOrganization(organization) {
    if(organization && !this.#allowed.has(organization)) throw new Error('Unavailable organization');
    if(this.state.organization===organization) return;
    this.#generation++; this.state=this.empty(organization); this.render(this.state);
  }
  get generation(){return this.#generation;}
  newGeneration(){return ++this.#generation;}
  current(g) { return g===this.#generation && this.#allowed.has(this.state.organization); }
  fail(error, patch={}) {
    if(patch.phase==='error'&&[401,403,404].includes(error.status)){
      ++this.#generation;this.state=this.empty(this.state.organization);
    }
    this.emit({errorStatus:error.status??null,...patch});if(error.status===401)this.expired();
  }
  async list(skip=0) {
    if(!this.state.organization || this.state.phase.startsWith('saving')) return;
    if(!Number.isInteger(skip)||skip<0||skip>1000000) throw new Error('Invalid page');
    const g=++this.#generation, org=this.state.organization;
    this.state={...this.empty(org),phase:'loading',skip}; this.render(this.state);
    try { const page=await this.api.incidents(org,skip,this.listLimit); if(this.current(g)) this.emit({phase:'list',items:page.items,nextSkip:page.nextSkip}); }
    catch(e) { if(this.current(g)) this.fail(e,{phase:'error'}); }
  }
  async open(id, savedMessage='') {
    if(!this.state.organization || this.state.phase.startsWith('saving') || !isUuid(id)) return;
    const g=++this.#generation,org=this.state.organization;
    this.state={...this.empty(org),phase:'loading-detail'}; this.render(this.state);
    try { const item=await this.api.incident(org,id); if(!this.current(g)) return; this.emit({phase:'detail',item,savedMessage}); await this.history(g); }
    catch(e) { if(this.current(g)) this.fail(e,{phase:'error'}); }
  }
  async history(g=this.#generation) {
    if(!this.state.item || this.state.historyLoading) return;
    const org=this.state.organization,id=this.state.item.id,after=this.state.events.at(-1)?.revision??0;
    this.emit({historyLoading:true,historyError:null});
    try { const page=await this.api.incidentEvents(org,id,after); if(this.current(g)) this.emit({events:[...this.state.events,...page.items],nextAfterRevision:page.nextAfterRevision,historyLoading:false}); }
    catch(e) { if(this.current(g)) { if([403,404].includes(e.status)) this.fail(e,{phase:'error',item:null,events:[],historyLoading:false}); else { this.emit({historyLoading:false,historyError:e.status??0}); if(e.status===401) this.expired(); } } }
  }
  async begin() {
    if(!this.state.organization || this.state.phase.startsWith('saving')) return;
    ++this.#generation; this.state={...this.empty(this.state.organization),phase:'form'}; this.render(this.state); await this.categories();
  }
  async categories() {
    if(!(this.state.phase==='form'||this.state.phase==='change'&&this.state.changeMode==='edit')||this.state.catalogLoading) return;
    const g=this.#generation,skip=this.state.categories.length ? this.state.categoryNextSkip : 0;
    if(skip===null) return;
    this.emit({catalogLoading:true,catalogError:null});
    try { const page=await this.api.categories(skip); if(this.current(g)) this.emit({categories:[...this.state.categories,...page.items],categoryNextSkip:page.nextSkip,catalogLoading:false}); }
    catch(e) { if(this.current(g)) {this.emit({catalogLoading:false,catalogError:e.status??0});if(e.status===401)this.expired();} }
  }
  async create(fields) {
    if(this.state.phase!=='form'||this.state.catalogLoading||this.state.uncertain||this.state.errorStatus===403) return;
    if(!this.state.categories.some(c=>c.id===fields.categoryId)) throw new Error('Select an available category');
    const g=this.#generation,org=this.state.organization;this.emit({phase:'saving',errorStatus:null});
    try {
      const item=await this.api.createIncident(org,fields); if(!this.current(g)) return;
      this.emit({phase:'detail',item,created:true}); this.saved(item); await this.history(g);
    } catch(e) {
      if(!this.current(g)) return;
      // Timeout, transport, invalid 2xx or 5xx can follow a committed write. Never retry blindly.
      this.fail(e,{phase:'form',uncertain:!e.status||e.status>=500});
    }
  }
  async beginChange(mode) {
    if(!this.state.item||this.state.phase.startsWith('saving')||!['edit','assignment'].includes(mode))return;
    const g=++this.#generation,org=this.state.organization,id=this.state.item.id;
    this.state={...this.empty(org),phase:'loading-change',changeMode:mode};this.render(this.state);
    try {
      const ctx=await this.api.incidentChangeContext(org,id);if(!this.current(g))return;
      if(!(mode==='edit'?ctx.canEdit:ctx.canAssign)){this.emit({phase:'detail',item:ctx.incident,errorStatus:409,savedMessage:'Este incidente requiere reapertura antes de modificarlo.'});return;}
      this.emit({phase:'change',item:ctx.incident,editBase:ctx.incident});
      if(mode==='edit')await this.categories();else await this.assignees();
    }catch(e){if(this.current(g))this.fail(e,{phase:'error',item:null,editBase:null,candidates:[]});}
  }
  async assignees(reset=false) {
    if(this.state.phase!=='change'||this.state.changeMode!=='assignment'||this.state.candidateLoading)return;
    const g=this.#generation,skip=reset?0:this.state.candidates.length?this.state.candidateNextSkip:0;if(skip===null)return;
    this.emit({candidateLoading:true,candidateError:null,...(reset?{candidates:[],candidateNextSkip:null}:{})});
    try {
      const page=await this.api.incidentAssignees(this.state.organization,this.state.editBase.id,skip);if(!this.current(g))return;
      if(page.incidentRevision!==this.state.editBase.revision){this.emit({conflict:true,candidateLoading:false});return;}
      const members=new Map([...this.state.candidates,...page.items].map(m=>[m.membershipId,m]));
      this.emit({candidates:[...members.values()],candidateNextSkip:page.nextSkip,candidateLoading:false});
    }catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error',item:null,editBase:null,candidates:[],candidateLoading:false});else this.emit({candidateLoading:false,candidateError:e.status??0});}}
  }
  async latest() {
    if(this.state.phase!=='change'||this.state.latestLoading)return;
    const g=this.#generation,org=this.state.organization,id=this.state.editBase.id;this.emit({latestLoading:true,latestError:null});
    try{const item=await this.api.incident(org,id);if(this.current(g))this.emit({latest:item,latestLoading:false});}
    catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error',item:null,editBase:null,candidates:[],latestLoading:false});else this.emit({latestLoading:false,latestError:e.status??0});}}
  }
  async change(fields) {
    if(this.state.phase!=='change'||this.state.conflict||this.state.uncertain||this.state.catalogLoading||this.state.candidateLoading)return;
    const mode=this.state.changeMode,base=this.state.editBase,g=this.#generation,org=this.state.organization;
    if(mode==='edit'&&fields.categoryId!==base.categoryId&&!this.state.categories.some(c=>c.id===fields.categoryId))throw new Error('Unavailable category');
    if(mode==='assignment'&&fields.assignedMembershipId!==null&&!this.state.candidates.some(c=>c.membershipId===fields.assignedMembershipId))throw new Error('Unavailable assignee');
    this.emit({phase:'saving-change',errorStatus:null});
    try{
      const item=await this.api.changeIncident(org,base.id,base.revision,mode,fields);if(!this.current(g))return;
      this.emit({phase:'detail',item,latest:null,conflict:false,uncertain:false,events:[],nextAfterRevision:null,savedMessage:mode==='edit'?'Cambios guardados correctamente.':'Responsable actualizado correctamente.'});this.saved(item);await this.history(g);
    }catch(e){if(!this.current(g))return;
      if([401,403,404].includes(e.status))this.fail(e,{phase:'error',item:null,editBase:null,candidates:[]});
      else this.fail(e,{phase:'change',conflict:e.status===409,uncertain:!e.status||e.status>=500});
    }
  }

}

Object.assign(IncidentController.prototype,assetMethods);

Object.assign(IncidentController.prototype,capabilityMethods);

Object.assign(IncidentController.prototype,impactMethods);

Object.assign(IncidentController.prototype,contextMethods);

Object.assign(IncidentController.prototype,criticalityMethods);

Object.assign(IncidentController.prototype,severityMethods);

Object.assign(IncidentController.prototype,workflowMethods,executionMethods,executionTaskMethods,executionControlMethods,evidenceMethods,aiMethods);

Object.assign(IncidentController.prototype,riskMethods);

Object.assign(IncidentController.prototype,closureMethods);

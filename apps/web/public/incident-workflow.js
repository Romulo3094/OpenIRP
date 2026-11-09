export const workflowMethods={
 async openWorkflow(){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;
  const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-workflow'};this.render(this.state);
  try{const item=await this.api.incidentWorkflow(org,id);if(!this.current(g))return;
   const readiness=await this.api.incidentReadiness(org,id,item);if(this.current(g))this.emit({phase:'workflow',item,readiness});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async beginWorkflow(){
  const s=this.state;if(s.phase!=='workflow'||!s.item)return;const g=this.newGeneration();
  this.emit({phase:'loading-workflow',workflowEditing:false,editBase:null,latest:null,latestReadiness:null,conflict:false,uncertain:false,errorStatus:null,latestLoading:false,latestError:null,readiness:null});
  try{const ctx=await this.api.incidentWorkflowEdit(s.organization,s.item.id);if(!this.current(g))return;
   // A successful edit-context call authenticates an active writer even for terminal incidents.
   // canEdit=false prohibits ordinary edits there; the only workflow choice is reopening.
   const readiness=await this.api.incidentReadiness(s.organization,s.item.id,ctx.incident);if(!this.current(g))return;
   this.emit({phase:'workflow',item:ctx.incident,readiness,workflowEditing:true,editBase:ctx.incident});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async workflowLatest(){
  const s=this.state;if(s.phase!=='workflow'||!s.editBase||!s.workflowEditing||s.latestLoading)return;const g=this.generation;
  this.emit({latestLoading:true,latestError:null});
  try{const item=await this.api.incidentWorkflow(s.organization,s.editBase.id);if(!this.current(g))return;
   const readiness=await this.api.incidentReadiness(s.organization,s.editBase.id,item);if(this.current(g))this.emit({latest:item,latestReadiness:readiness,latestLoading:false});
  }catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveWorkflow(fields){
  const s=this.state;if(s.phase!=='workflow'||!s.workflowEditing||!s.editBase||s.conflict||s.uncertain)return;const g=this.generation;
  this.emit({phase:'saving-workflow',errorStatus:null});
  try{const item=await this.api.transitionIncident(s.organization,s.editBase.id,s.editBase,fields);if(!this.current(g))return;
   this.emit({phase:'detail',item,workflowEditing:false,editBase:null,readiness:null,latest:null,latestReadiness:null});this.saved(item);
   await this.open(item.id,'Estado actualizado. Revisa el historial y la preparación de cierre vigentes.');
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'workflow',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

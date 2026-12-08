export const criticalityMethods={
 async openCriticality(){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;
  const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-criticality'};this.render(this.state);
  try{const item=await this.api.incidentCriticality(org,id);if(this.current(g))this.emit({phase:'criticality',item});}
  catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async beginCriticality(){
  const s=this.state;if(s.phase!=='criticality'||!s.item)return;
  const g=this.newGeneration();this.emit({phase:'loading-criticality',criticalityEditing:false,editBase:null,latest:null,conflict:false,uncertain:false,errorStatus:null,latestLoading:false,latestError:null});
  try{const ctx=await this.api.incidentCriticalityEdit(s.organization,s.item.id);if(!this.current(g))return;
   this.emit({phase:'criticality',item:ctx.incident,criticalityEditing:ctx.canEdit,editBase:ctx.canEdit?ctx.incident:null,savedMessage:ctx.canEdit?'':'El incidente debe estar abierto para evaluar su criticidad.'});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async criticalityLatest(){
  const s=this.state;if(s.phase!=='criticality'||!s.editBase||!s.criticalityEditing||s.latestLoading)return;
  const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const latest=await this.api.incidentCriticality(s.organization,s.editBase.id);if(this.current(g))this.emit({latest,latestLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveCriticality(fields){
  const s=this.state;if(s.phase!=='criticality'||!s.criticalityEditing||!s.editBase||s.conflict||s.uncertain)return;
  const g=this.generation;this.emit({phase:'saving-criticality',errorStatus:null,savedMessage:''});
  try{const item=await this.api.assessIncidentCriticality(s.organization,s.editBase.id,s.editBase.revision,fields);if(!this.current(g))return;
   this.newGeneration();
   this.emit({phase:'criticality',item,criticalityEditing:false,editBase:null,latest:null,latestLoading:false,latestError:null,savedMessage:'Evaluación de criticidad guardada. Los datos mostrados corresponden al guardado confirmado.'});this.saved(item);
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'criticality',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

export const contextMethods={
 async openContext(){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;
  const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-context'};this.render(this.state);
  try{const item=await this.api.incidentContext(org,id);if(this.current(g))this.emit({phase:'context',item});}
  catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async beginContext(){
  const s=this.state;if(s.phase!=='context'||!s.item)return;
  const g=this.newGeneration();this.emit({phase:'loading-context',contextEditing:false,editBase:null,latest:null,conflict:false,uncertain:false,errorStatus:null,latestLoading:false,latestError:null});
  try{const ctx=await this.api.incidentContextEdit(s.organization,s.item.id);if(!this.current(g))return;
   this.emit({phase:'context',item:ctx.incident,contextEditing:ctx.canEdit,editBase:ctx.canEdit?ctx.incident:null,savedMessage:ctx.canEdit?'':'El incidente debe estar abierto para evaluar su contexto operativo.'});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async contextLatest(){
  const s=this.state;if(s.phase!=='context'||!s.editBase||!s.contextEditing||s.latestLoading)return;
  const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const latest=await this.api.incidentContext(s.organization,s.editBase.id);if(this.current(g))this.emit({latest,latestLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveContext(fields){
  const s=this.state;if(s.phase!=='context'||!s.contextEditing||!s.editBase||s.conflict||s.uncertain)return;
  const g=this.generation;this.emit({phase:'saving-context',errorStatus:null,savedMessage:''});
  try{const item=await this.api.assessIncidentContext(s.organization,s.editBase.id,s.editBase.revision,fields);if(!this.current(g))return;
   this.newGeneration();
   this.emit({phase:'context',item,contextEditing:false,editBase:null,latest:null,latestLoading:false,latestError:null,savedMessage:'Evaluación de contexto operativo guardada. Los datos mostrados corresponden al guardado confirmado.'});this.saved(item);
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'context',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

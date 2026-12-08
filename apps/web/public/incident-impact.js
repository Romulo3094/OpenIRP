export const impactMethods={
 async openImpact(){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;
  const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-impact'};this.render(this.state);
  try{const item=await this.api.incidentImpact(org,id);if(this.current(g))this.emit({phase:'impact',item});}
  catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async beginImpact(){
  const s=this.state;if(s.phase!=='impact'||!s.item)return;
  const g=this.newGeneration();this.emit({phase:'loading-impact',impactEditing:false,editBase:null,latest:null,conflict:false,uncertain:false,errorStatus:null,latestLoading:false,latestError:null});
  try{const ctx=await this.api.incidentImpactContext(s.organization,s.item.id);if(!this.current(g))return;
   this.emit({phase:'impact',item:ctx.incident,impactEditing:ctx.canEdit,editBase:ctx.canEdit?ctx.incident:null,savedMessage:ctx.canEdit?'':'El incidente debe estar abierto para evaluar su impacto.'});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async impactLatest(){
  const s=this.state;if(s.phase!=='impact'||!s.editBase||!s.impactEditing||s.latestLoading)return;
  const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const latest=await this.api.incidentImpact(s.organization,s.editBase.id);if(this.current(g))this.emit({latest,latestLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveImpact(fields){
  const s=this.state;if(s.phase!=='impact'||!s.impactEditing||!s.editBase||s.conflict||s.uncertain)return;
  const g=this.generation;this.emit({phase:'saving-impact',errorStatus:null,savedMessage:''});
  try{const item=await this.api.assessIncidentImpact(s.organization,s.editBase.id,s.editBase.revision,fields);if(!this.current(g))return;
   this.newGeneration();
   this.emit({phase:'impact',item,impactEditing:false,editBase:null,latest:null,latestLoading:false,latestError:null,savedMessage:'Evaluación CIA guardada. Los datos mostrados corresponden al guardado confirmado.'});this.saved(item);
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'impact',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

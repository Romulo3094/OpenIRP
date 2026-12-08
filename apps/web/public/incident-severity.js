export const severityMethods={
 async openSeverity(){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;
  const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-severity'};this.render(this.state);
  try{const item=await this.api.incidentSeverity(org,id);if(this.current(g))this.emit({phase:'severity',item});}
  catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async beginSeverity(){
  const s=this.state;if(s.phase!=='severity'||!s.item)return;
  const g=this.newGeneration();this.emit({phase:'loading-severity',severityEditing:false,editBase:null,latest:null,conflict:false,uncertain:false,errorStatus:null,latestLoading:false,latestError:null});
  try{const ctx=await this.api.incidentSeverityEdit(s.organization,s.item.id);if(!this.current(g))return;
   this.emit({phase:'severity',item:ctx.incident,severityEditing:ctx.canEdit&&(ctx.incident.severityRuleVersion===null||ctx.incident.severityRuleVersion==='openirp-severity-v1'),editBase:ctx.canEdit?ctx.incident:null,savedMessage:ctx.canEdit?'':'El incidente debe estar abierto para evaluar su severidad.'});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async severityLatest(){
  const s=this.state;if(s.phase!=='severity'||!s.editBase||!s.severityEditing||s.latestLoading)return;
  const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const latest=await this.api.incidentSeverity(s.organization,s.editBase.id);if(this.current(g))this.emit({latest,latestLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveSeverity(fields){
  const s=this.state;if(s.phase!=='severity'||!s.severityEditing||!s.editBase||s.conflict||s.uncertain)return;
  const g=this.generation;this.emit({phase:'saving-severity',errorStatus:null,savedMessage:''});
  try{const item=await this.api.assessIncidentSeverity(s.organization,s.editBase.id,s.editBase,fields);if(!this.current(g))return;
   this.newGeneration();
   this.emit({phase:'severity',item,severityEditing:false,editBase:null,latest:null,latestLoading:false,latestError:null,savedMessage:'Evaluación de severidad guardada. Los datos mostrados corresponden al guardado confirmado.'});this.saved(item);
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'severity',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

export const riskMethods={
 async openRisk(message=''){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-risk'};this.render(this.state);
  try{const snapshot=await this.api.incidentRiskSnapshot(org,id);if(!this.current(g))return;this.emit({phase:'risk',...snapshot,savedMessage:message});await this.loadRiskHistory();}
  catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async loadRiskHistory(){
  const s=this.state;if(s.phase!=='risk'||s.riskHistoryLoading||s.riskEditing)return;const after=s.riskHistory.length?s.riskNext:0;if(after===null)return;const g=this.generation;
  this.emit({riskHistoryLoading:true,riskHistoryError:null});
  try{const page=await this.api.incidentRiskHistory(s.organization,s.item.id,after,s.item.revision);if(this.current(g))this.emit({riskHistory:[...this.state.riskHistory,...page.items],riskNext:page.nextAfterRevision,riskHistoryLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({riskHistoryLoading:false,riskHistoryError:e.status??0});}}
 },
 async beginRisk(){
  const s=this.state;if(s.phase!=='risk'||!s.item)return;const g=this.newGeneration();
  this.emit({phase:'loading-risk',riskEditing:false,editBase:null,riskBaseReadiness:null,latest:null,latestReadiness:null,conflict:false,uncertain:false,errorStatus:null,latestLoading:false,latestError:null,riskHistory:[],riskNext:null,riskHistoryLoading:false,riskHistoryError:null});
  try{const snapshot=await this.api.incidentRiskSnapshot(s.organization,s.item.id,true);if(!this.current(g))return;
   const eligible=snapshot.item.status==='RESOLVED'&&snapshot.readiness.classificationComplete;
   this.emit({phase:'risk',...snapshot,riskEditing:eligible,editBase:eligible?snapshot.item:null,riskBaseReadiness:eligible?snapshot.readiness:null,savedMessage:eligible?'':'La evaluación requiere un incidente resuelto y una clasificación completa.'});
   if(!eligible)await this.loadRiskHistory();
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async riskLatest(){
  const s=this.state;if(s.phase!=='risk'||!s.editBase||!s.riskEditing||s.latestLoading)return;const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const snapshot=await this.api.incidentRiskSnapshot(s.organization,s.editBase.id);if(this.current(g))this.emit({latest:snapshot.item,latestReadiness:snapshot.readiness,latestLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveRisk(fields){
  const s=this.state;if(s.phase!=='risk'||!s.riskEditing||!s.editBase||!s.riskBaseReadiness||s.conflict||s.uncertain)return;const g=this.generation;this.emit({phase:'saving-risk',errorStatus:null});
  try{await this.api.reviewIncidentRisk(s.organization,s.editBase.id,s.editBase,s.riskBaseReadiness,fields);if(!this.current(g))return;
   this.emit({phase:'risk',riskEditing:false,editBase:null,riskBaseReadiness:null,latest:null,latestReadiness:null});this.saved(s.item);
   await this.openRisk('Evaluación de riesgo registrada. Consulta su vigencia y el historial.');
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'risk',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

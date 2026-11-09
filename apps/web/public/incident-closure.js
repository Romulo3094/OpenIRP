export const closureMethods={
 async openClosure(message=''){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-closure'};this.render(this.state);
  try{const s=await this.api.incidentClosureSnapshot(org,id);if(this.current(g))this.emit({phase:'closure',...s,savedMessage:message});}
  catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async beginClosure(mode){
  const s=this.state;if(s.phase!=='closure'||!s.item||!['direct','request','decide'].includes(mode))return;const g=this.newGeneration();
  this.emit({phase:'loading-closure',closureMode:null,editBase:null,closureBaseReadiness:null,latest:null,latestReadiness:null,conflict:false,uncertain:false,errorStatus:null,latestLoading:false,latestError:null});
  try{const snapshot=await this.api.incidentClosureSnapshot(s.organization,s.item.id,true);if(!this.current(g))return;
   const r=snapshot.readiness,eligible=snapshot.item.status==='RESOLVED'&&(mode==='direct'?r.canCloseDirectly:mode==='request'?r.canRequestClosure:r.closureRequestCurrent);
   this.emit({phase:'closure',...snapshot,closureMode:eligible?mode:null,editBase:eligible?snapshot.item:null,closureBaseReadiness:eligible?r:null,savedMessage:eligible?'':'El contexto actual no permite esta operación. Revisa los requisitos y permisos vigentes.'});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async closureLatest(){
  const s=this.state;if(s.phase!=='closure'||!s.closureMode||!s.editBase||s.latestLoading)return;const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const snapshot=await this.api.incidentClosureSnapshot(s.organization,s.editBase.id);if(this.current(g))this.emit({latest:snapshot.item,latestReadiness:snapshot.readiness,latestLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveClosure(fields){
  const s=this.state;if(s.phase!=='closure'||!s.closureMode||!s.editBase||!s.closureBaseReadiness||s.conflict||s.uncertain)return;const g=this.generation;this.emit({phase:'saving-closure',errorStatus:null});
  try{const item=await this.api.submitIncidentClosure(s.organization,s.editBase.id,s.editBase,s.closureBaseReadiness,s.closureMode,fields);if(!this.current(g))return;
   const message=s.closureMode==='request'?'Solicitud de cierre registrada. Requiere una decisión administrativa vigente.':s.closureMode==='decide'&&!fields.approve?'Solicitud rechazada. El incidente permanece resuelto.':'Cierre confirmado. Consulta el estado y el historial.';
   this.emit({phase:'closure',item,closureMode:null,editBase:null,closureBaseReadiness:null,latest:null,latestReadiness:null});this.saved(item);await this.openClosure(message);
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'closure',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

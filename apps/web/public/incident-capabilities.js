// Incident and dependency revisions stay frozen until an explicit new review.
export const capabilityMethods={
 async openCapabilities(savedMessage='',startSkip=0){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;
  const id=this.state.item.id,org=this.state.organization,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-capabilities',capabilitiesStart:startSkip};this.render(this.state);
  try{const item=await this.api.incident(org,id);if(!this.current(g))return;this.emit({phase:'capabilities',item,savedMessage});await this.loadCapabilities();}
  catch(e){if(this.current(g))this.fail(e,{phase:'error',savedMessage});}
 },
 async loadCapabilities(){
  const s=this.state;if(s.phase!=='capabilities'||s.capabilitiesLoading||s.capabilityBase||s.capabilitiesChanged)return;
  const skip=s.capabilities.length?s.capabilitiesNext:(s.capabilitiesStart??0);if(skip===null)return;
  const g=this.generation;this.emit({capabilitiesLoading:true,capabilitiesError:null});
  try{const p=await this.api.incidentCapabilities(s.organization,s.item.id,skip);if(!this.current(g))return;
   if(p.incidentRevision!==s.item.revision||p.items.some(c=>s.capabilities.some(old=>old.capabilityId===c.capabilityId))){this.emit({capabilitiesLoading:false,capabilitiesChanged:true});return;}
   const locations={...s.capabilityLocations};p.items.forEach(c=>locations[c.capabilityId]=skip);
   this.emit({capabilities:[...s.capabilities,...p.items],capabilityLocations:locations,capabilitiesNext:p.nextSkip,capabilitiesLoading:false});
  }catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({capabilitiesLoading:false,capabilitiesError:e.status??0});}}
 },
 async beginCapability(id){
  const s=this.state;if(s.phase!=='capabilities'||s.capabilitiesLoading||s.capabilitiesChanged||!s.capabilities.some(c=>c.capabilityId===id))return;
  const g=this.newGeneration(),skip=s.capabilityLocations[id];
  this.emit({phase:'loading-capabilities',capabilityBase:null,capabilityLatest:null,latestLoading:false,latestError:null,editBase:null,conflict:false,uncertain:false,errorStatus:null});
  try{const ctx=await this.api.incidentChangeContext(s.organization,s.item.id);if(!this.current(g))return;
   if(!ctx.canEdit){this.emit({phase:'capabilities',item:ctx.incident,capabilitiesChanged:ctx.incident.revision!==s.item.revision,savedMessage:'El incidente debe estar abierto para modificar capacidades.'});return;}
   const p=await this.api.incidentCapabilities(s.organization,s.item.id,skip);if(!this.current(g))return;
   const base=p.items.find(c=>c.capabilityId===id);
   if(p.incidentRevision!==ctx.incident.revision||!base){this.emit({phase:'capabilities',item:ctx.incident,capabilitiesChanged:true});return;}
   this.emit({phase:'capabilities',item:ctx.incident,editBase:ctx.incident,capabilityBase:base,capabilityEditSkip:skip});
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async capabilityLatest(){
  const s=this.state;if(s.phase!=='capabilities'||!s.capabilityBase||s.latestLoading)return;
  const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const p=await this.api.incidentCapabilities(s.organization,s.editBase.id,s.capabilityEditSkip);if(!this.current(g))return;
   this.emit({capabilityLatest:{incidentRevision:p.incidentRevision,capability:p.items.find(c=>c.capabilityId===s.capabilityBase.capabilityId)??null},latestLoading:false});
  }catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveCapability(fields){
  const s=this.state;if(s.phase!=='capabilities'||!s.capabilityBase||s.conflict||s.uncertain)return;
  const g=this.generation;this.emit({phase:'saving-capability',errorStatus:null,savedMessage:''});
  try{await this.api.assessIncidentCapability(s.organization,s.editBase.id,s.editBase.revision,s.capabilityBase,fields);if(!this.current(g))return;
   this.emit({phase:'capabilities',capabilityBase:null,editBase:null,capabilities:[],capabilityLatest:null});this.saved(s.item);
   await this.openCapabilities('Evaluación de capacidad guardada. La disponibilidad declarada requiere revisión humana.',s.capabilityEditSkip);
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'capabilities',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

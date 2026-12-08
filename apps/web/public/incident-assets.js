// Replies are owned by the same tenant/navigation generation as the incident.
export const assetMethods={
 async openAssets(savedMessage=''){
  if(!this.state.item||this.state.phase.startsWith('saving'))return;
  const id=this.state.item.id,org=this.state.organization,g=this.newGeneration();
  this.state={...this.empty(org),phase:'loading-assets'};this.render(this.state);
  try{const item=await this.api.incident(org,id);if(!this.current(g))return;this.emit({phase:'assets',item,savedMessage});await this.loadAssets();}
  catch(e){if(this.current(g))this.fail(e,{phase:'error',savedMessage});}
 },
 async loadAssets(){
  if(this.state.phase!=='assets'||this.state.assetsLoading||this.state.assetMode)return;
  const g=this.generation,skip=this.state.assets.length?this.state.assetsNext:0;if(skip===null)return;
  this.emit({assetsLoading:true,assetsError:null});
  try{const p=await this.api.incidentAssets(this.state.organization,this.state.item.id,skip);if(this.current(g))this.emit({assets:[...new Map([...this.state.assets,...p.items].map(a=>[a.id,a])).values()],assetsNext:p.nextSkip,assetsLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({assetsLoading:false,assetsError:e.status??0});}}
 },
 async beginAsset(mode,association=null){
  if(this.state.phase!=='assets'||this.state.assetsLoading||!['report','attach','link','evaluate'].includes(mode))return;
  if(mode==='link'&&!this.state.assets.some(a=>a.id===association&&a.assetId===null))return;
  const org=this.state.organization,id=this.state.item.id,g=this.newGeneration();
  this.emit({phase:'loading-assets',assetMode:null,editBase:null,inventory:[],inventoryNext:null,inventoryLoading:false,inventoryError:null,latest:null,latestLoading:false,latestError:null,conflict:false,uncertain:false,errorStatus:null});
  try{const ctx=await this.api.incidentChangeContext(org,id);if(!this.current(g))return;
   if(!ctx.canEdit||mode==='evaluate'&&ctx.incident.status!=='REGISTERED'){this.emit({phase:'assets',item:ctx.incident,savedMessage:'El estado actual no permite esta operación.'});return;}
   this.emit({phase:'assets',item:ctx.incident,editBase:ctx.incident,assetMode:mode,assetAssociation:association});
   if(['attach','link'].includes(mode))await this.loadInventory();
  }catch(e){if(this.current(g))this.fail(e,{phase:'error'});}
 },
 async loadInventory(){
  if(this.state.phase!=='assets'||!['attach','link'].includes(this.state.assetMode)||this.state.inventoryLoading||this.state.conflict||this.state.uncertain)return;
  const g=this.generation,skip=this.state.inventory.length?this.state.inventoryNext:0;if(skip===null)return;
  this.emit({inventoryLoading:true,inventoryError:null});
  try{const p=await this.api.inventoryAssets(this.state.organization,skip);if(this.current(g))this.emit({inventory:[...new Map([...this.state.inventory,...p.items].map(a=>[a.id,a])).values()],inventoryNext:p.nextSkip,inventoryLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({inventoryLoading:false,inventoryError:e.status??0});}}
 },
 async assetLatest(){
  if(this.state.phase!=='assets'||!this.state.editBase||this.state.latestLoading)return;
  const g=this.generation;this.emit({latestLoading:true,latestError:null});
  try{const item=await this.api.incident(this.state.organization,this.state.editBase.id);if(this.current(g))this.emit({latest:item,latestLoading:false});}
  catch(e){if(this.current(g)){if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.emit({latestLoading:false,latestError:e.status??0});}}
 },
 async saveAsset(fields){
  const s=this.state;if(s.phase!=='assets'||!s.assetMode||s.conflict||s.uncertain||s.inventoryLoading||s.inventoryError!==null)return;
  if(['attach','link'].includes(s.assetMode)&&!s.inventory.some(a=>a.id===fields.assetId&&a.status==='Active'))throw new Error('Unavailable inventory asset');
  const g=this.generation;this.emit({phase:'saving-assets',errorStatus:null,savedMessage:''});
  try{await this.api.changeIncidentAsset(s.organization,s.editBase.id,s.editBase.revision,s.assetMode,{...fields,association:s.assetAssociation});if(!this.current(g))return;
   // Success receipt is authoritative. Reload explicitly; a failed follow-up GET never replays a write.
   this.emit({phase:'assets',assetMode:null,editBase:null,inventory:[],assets:[],savedMessage:'Cambio confirmado. Actualizando los activos…'});
   this.saved(s.item);await this.openAssets('Cambio guardado. Consulta los activos y la evaluación vigentes.');
  }catch(e){if(!this.current(g))return;if([401,403,404].includes(e.status))this.fail(e,{phase:'error'});else this.fail(e,{phase:'assets',conflict:e.status===409,uncertain:!e.status||e.status>=500});}
 }
};

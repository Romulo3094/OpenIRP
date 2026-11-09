import { assetKinds,criticalities } from './incident-assets-api.js';
const $=id=>document.getElementById(id),text=(id,v)=>{$(id).textContent=v;};
export class IncidentAssetsView{
 constructor(view){this.view=view;this.key='';
  $('detail-assets').addEventListener('click',()=>void view.controller.openAssets());
  $('assets-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openAssets();});
  $('assets-more').addEventListener('click',()=>void view.controller.loadAssets());
  for(const mode of ['report','attach','evaluate'])$('asset-'+mode).addEventListener('click',()=>{if(this.confirmLeave())void view.controller.beginAsset(mode);});
  $('inventory-more').addEventListener('click',()=>void view.controller.loadInventory());
  $('asset-latest').addEventListener('click',()=>void view.controller.assetLatest());
  $('asset-reload').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.beginAsset(view.state.assetMode,view.state.assetAssociation);});
  $('asset-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
 }
 dirty(){return !!this.view.state.assetMode&&['asset-name','asset-context','asset-reason','asset-inventory','asset-type','asset-criticality'].some(id=>$(id).value);}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartarán los datos que aún no has guardado. ¿Quieres continuar?'));}
 async submit(){const s=this.view.state;if(s.phase!=='assets'||!s.assetMode||s.conflict||s.uncertain)return;
  const f={reportedName:$('asset-name').value,reportedType:$('asset-type').value,reportedCriticality:$('asset-criticality').value===''?null:$('asset-criticality').value,reportedContext:$('asset-context').value||null,reason:$('asset-reason').value,assetId:$('asset-inventory').value};
  let error='',focus='asset-reason';
  if(!f.reason.trim()||f.reason.length>2000)error='Explica el motivo, hasta 2000 caracteres.';
  else if(s.assetMode==='report'&&(!f.reportedName.trim()||f.reportedName.length>200||!Object.hasOwn(assetKinds,f.reportedType))){error='Escribe un nombre y selecciona el tipo observado.';focus=!f.reportedName.trim()?'asset-name':'asset-type';}
  else if(['attach','link'].includes(s.assetMode)&&!s.inventory.some(a=>a.id===f.assetId&&a.status==='Active')){error='Selecciona un activo disponible del inventario.';focus='asset-inventory';}
  else if(f.reportedContext?.length>2000){error='Usa hasta 2000 caracteres para el contexto.';focus='asset-context';}
  if(error){text('asset-notice',error);$('asset-notice').hidden=false;$(focus).focus();return;}
  await this.view.controller.saveAsset(f);
 }
 render(s){const visible=['assets','saving-assets'].includes(s.phase),loading=s.phase==='loading-assets',saving=s.phase==='saving-assets',locked=saving||s.conflict||s.uncertain;
  $('incident-assets').hidden=!visible;$('detail-assets').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Activos afectados y evaluación inicial');text('incident-subtitle','Conserva lo observado y distingue los datos del inventario.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando contexto y permisos actuales…');}
  if(!visible||!s.assetMode){this.key='';$('asset-form').reset();$('asset-inventory').replaceChildren();text('asset-comparison','');}
  $('asset-form').hidden=!visible||!s.assetMode;
  $('asset-conflict').hidden=!visible||!s.assetMode||!(s.conflict||s.uncertain);
  if(!visible){$('asset-rows').replaceChildren();text('assets-summary','');text('asset-revision','');text('asset-notice','');return;}
  text('assets-summary',`${s.item.title} · revisión ${s.item.revision}. ${s.assetsLoading?'Consultando activos…':s.assetsError!==null?'No pudimos consultar los activos; puedes reintentar.':s.assets.length?'Observaciones registradas en esta consulta.':'No hay activos registrados en esta consulta.'}`);
  $('asset-rows').replaceChildren();
  for(const a of s.assets){const li=document.createElement('li');const h=document.createElement('h3');h.textContent=a.reportedName;const p=document.createElement('p');p.textContent=`Observado: ${assetKinds[a.reportedType]} · Criticidad: ${a.reportedCriticality?criticalities[a.reportedCriticality]:'Desconocida'} · Revisión ${a.reportedAtRevision}`;const context=document.createElement('p');context.className='incident-preserve';context.textContent=a.reportedContext??'Sin contexto adicional';const link=document.createElement('p');link.textContent=a.assetId?`Vinculado al activo ${a.assetId} en revisión ${a.linkedAtRevision}. La observación original se conserva.`:'Sin vínculo al inventario';li.append(h,p,context,link);
   if(a.assetId===null&&!['CLOSED','DISCARDED'].includes(s.item.status)){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Vincular al inventario';b.disabled=saving||s.assetsLoading;b.addEventListener('click',()=>{if(this.confirmLeave())void this.view.controller.beginAsset('link',a.id);});li.append(b);}$('asset-rows').append(li);}
  const terminal=['CLOSED','DISCARDED'].includes(s.item.status);
  for(const m of ['report','attach','evaluate']){$('asset-'+m).hidden=terminal||m==='evaluate'&&s.item.status!=='REGISTERED';$('asset-'+m).disabled=saving||s.assetsLoading;}
  $('assets-refresh').disabled=saving;$('assets-more').hidden=s.assetsNext===null&&s.assetsError===null;$('assets-more').disabled=saving||s.assetsLoading||!!s.assetMode;
  if(!s.assetMode)return;
  const key=[s.organization,s.item.id,s.editBase.revision,s.assetMode,s.assetAssociation].join('/');
  if(this.key!==key){$('asset-form').reset();this.key=key;$('asset-mode-title').tabIndex=-1;$('asset-mode-title').focus();}
  text('asset-revision',`Revisión a confirmar: ${s.editBase.revision}. El motivo quedará en el historial.`);
  text('asset-mode-title',({report:'Registrar activo observado',attach:'Asociar desde inventario',link:'Vincular observación existente',evaluate:'Iniciar evaluación'})[s.assetMode]);
  $('asset-observation').hidden=s.assetMode!=='report';$('asset-inventory-fields').hidden=!['attach','link'].includes(s.assetMode);$('asset-context-field').hidden=!['report','attach'].includes(s.assetMode);
  const selected=$('asset-inventory').value;const linked=new Set(s.assets.filter(a=>a.assetId).map(a=>a.assetId));
  $('asset-inventory').replaceChildren(new Option('Selecciona un activo',''),...s.inventory.filter(a=>a.status==='Active'&&!linked.has(a.id)).map(a=>new Option(`${a.name} · ${assetKinds[a.kind]} · ${criticalities[a.criticality]}`,a.id)));$('asset-inventory').value=selected;
  text('inventory-status',s.inventoryLoading?'Consultando inventario…':s.inventoryError!==null?'No pudimos consultar el inventario. Reintenta la consulta.':'Solo se ofrecen activos activos de esta organización.');
  $('inventory-more').hidden=s.inventoryNext===null&&s.inventoryError===null;$('inventory-more').disabled=locked||s.inventoryLoading;
  for(const id of ['asset-name','asset-context','asset-reason'])$(id).readOnly=locked;
  for(const id of ['asset-type','asset-criticality','asset-inventory'])$(id).disabled=locked||s.inventoryLoading;
  $('asset-save').disabled=locked||s.inventoryLoading||s.inventoryError!==null;text('asset-save',saving?'Guardando…':s.assetMode==='evaluate'?'Confirmar inicio de evaluación':'Guardar activo');
  const issue=s.conflict?'El incidente o el activo cambió. Revisa la versión actual antes de continuar.':s.uncertain?'No pudimos confirmar el resultado. Consulta la versión actual y los activos antes de volver a registrar; no se reenviará automáticamente.':s.errorStatus!==null?'No se pudo guardar. Revisa los datos y la disponibilidad del activo.':'';
  text('asset-notice',issue);$('asset-notice').hidden=!issue;
  $('asset-conflict').hidden=!(s.conflict||s.uncertain);$('asset-latest').disabled=s.latestLoading;$('asset-reload').disabled=s.latestLoading;
  text('asset-comparison',s.latest?`Versión consultada: revisión ${s.latest.revision} · ${s.latest.title}. Tu revisión original no se ha cambiado.`:s.latestLoading?'Consultando versión actual…':s.latestError!==null?'No pudimos consultar la versión actual.':'');
 }
}

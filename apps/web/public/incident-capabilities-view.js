import { availabilityLabels,capabilitySources } from './incident-capabilities-api.js';
const $=id=>document.getElementById(id),text=(id,v)=>{$(id).textContent=v;};
const active=s=>['capabilities','saving-capability'].includes(s.phase);
function paragraph(parent,value){const p=document.createElement('p');p.className='incident-preserve';p.textContent=value;parent.append(p);}
function describe(c){return `${availabilityLabels[c.effectiveAvailability]} · ${capabilitySources[c.source]} · Catálogo ${c.isActive?'activo':'inactivo'} (revisión ${c.catalogRevision}) · Perfil ${c.organizationCapabilityRevision}`;}
export class IncidentCapabilitiesView{
 constructor(view){this.view=view;this.key='';
  $('detail-capabilities').addEventListener('click',()=>void view.controller.openCapabilities());
  $('capabilities-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openCapabilities();});
  $('capabilities-more').addEventListener('click',()=>void view.controller.loadCapabilities());
  $('capability-compare').addEventListener('click',()=>void view.controller.capabilityLatest());
  $('capability-reload').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openCapabilities();});
  $('capability-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
  for(const id of ['capability-availability','capability-limitations','capability-reason'])$(id).addEventListener('input',()=>{text('capability-validation','');$(id).removeAttribute('aria-invalid');});
 }
 dirty(){const s=this.view.state;if(!active(s)||!s.capabilityBase)return false;return $('capability-reason').value!==''||$('capability-limitations').value!==(s.capabilityBase.limitations??'')||$('capability-availability').value!==(s.capabilityBase.overrideAvailability??'inherit');}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartará la evaluación de capacidad que aún no has guardado. ¿Quieres continuar?'));}
 async submit(){const s=this.view.state;if(s.phase!=='capabilities'||!s.capabilityBase||s.conflict||s.uncertain)return;
  const choice=$('capability-availability').value,f={availability:choice==='inherit'?null:choice,limitations:$('capability-limitations').value||null,reason:$('capability-reason').value};let issue='',field='capability-reason';
  if(!f.reason.trim()||f.reason.length>2000)issue='Explica el motivo de tu evaluación, hasta 2000 caracteres.';
  else if(!['inherit','Unknown','Available','Unavailable'].includes(choice)||!s.capabilityBase.isActive&&choice!=='inherit'){issue='Selecciona herencia o un estado permitido. En catálogo inactivo solo puedes restablecer herencia.';field='capability-availability';}
  else if(f.limitations?.length>2000){issue='Usa hasta 2000 caracteres para las limitaciones.';field='capability-limitations';}
  else if(s.capabilityBase.assessmentId&&f.availability===s.capabilityBase.overrideAvailability&&(f.limitations?.trim()||null)===s.capabilityBase.limitations)issue='No has cambiado la disponibilidad ni las limitaciones.';
  if(issue){text('capability-validation',issue);$(field).setAttribute('aria-invalid','true');$(field).focus();return;}
  await this.view.controller.saveCapability(f);
 }
 render(s){const visible=active(s),loading=s.phase==='loading-capabilities',saving=s.phase==='saving-capability',locked=saving||s.conflict||s.uncertain;
  $('incident-capabilities').hidden=!visible;$('detail-capabilities').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Capacidades de respuesta');text('incident-subtitle','Consulta el perfil general y documenta las condiciones de este incidente.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando capacidades y permisos vigentes…');}
  if(!visible||!s.capabilityBase){this.key='';$('capability-form').reset();$('capability-availability').replaceChildren();for(const id of ['capability-base','capability-validation','capability-comparison','capability-issue'])text(id,'');for(const id of ['capability-availability','capability-limitations','capability-reason'])$(id).removeAttribute('aria-invalid');}
  $('capability-form').hidden=!visible||!s.capabilityBase;$('capability-conflict').hidden=!visible||!s.capabilityBase||!(s.conflict||s.uncertain);
  $('capability-rows').replaceChildren();if(!visible){text('capabilities-summary','');return;}
  text('capabilities-summary',`${s.item.title} · revisión ${s.item.revision}. ${s.capabilitiesChanged?'El contexto cambió entre consultas. Actualiza las capacidades antes de continuar.':s.capabilitiesLoading?'Consultando capacidades…':s.capabilitiesError!==null?'No pudimos completar la consulta. Puedes reintentar.':s.capabilities.length?'Disponibilidad efectiva de las capacidades consultadas.':'No hay capacidades en esta consulta.'}`);
  $('capabilities-refresh').disabled=saving;$('capabilities-more').hidden=s.capabilitiesNext===null&&s.capabilitiesError===null;$('capabilities-more').disabled=saving||s.capabilitiesLoading||!!s.capabilityBase||s.capabilitiesChanged;
  if(!s.capabilitiesChanged&&!s.capabilityBase)for(const c of s.capabilities){const li=document.createElement('li');const heading=document.createElement('h3');heading.textContent=`${c.name} · ${c.code}`;li.append(heading);paragraph(li,describe(c));paragraph(li,`Perfil general: ${availabilityLabels[c.organizationAvailability]}${c.organizationCapabilityRevision===0?' (sin declaración)':''}. Evaluación específica: ${c.overrideAvailability===null?'Heredar':availabilityLabels[c.overrideAvailability]}.`);
   if(c.organizationNotes)paragraph(li,`Notas generales: ${c.organizationNotes}`);paragraph(li,`Limitaciones del incidente: ${c.limitations??'Sin limitaciones documentadas'}`);
   if(c.assessmentId)paragraph(li,`Evaluada en revisión ${c.assessedAtRevision}. Motivo: ${c.reason}`);
   if(!['CLOSED','DISCARDED'].includes(s.item.status)){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=c.isActive?'Evaluar esta capacidad':'Revisar herencia inactiva';b.disabled=saving||s.capabilitiesLoading;b.addEventListener('click',()=>{if(this.confirmLeave())void this.view.controller.beginCapability(c.capabilityId);});li.append(b);}$('capability-rows').append(li);}
  if(!s.capabilityBase)return;
  const b=s.capabilityBase,key=[s.organization,s.editBase.id,s.editBase.revision,b.capabilityId,b.catalogRevision,b.organizationCapabilityRevision].join('/');
  if(key!==this.key){$('capability-form').reset();$('capability-availability').replaceChildren(new Option('Selecciona cómo evaluar','choose'),new Option('Heredar el perfil organizacional','inherit'),...Object.entries(availabilityLabels).map(([v,l])=>{const option=new Option(l,v);option.disabled=!b.isActive;return option;}));$('capability-availability').value=!b.isActive&&b.overrideAvailability!==null?'choose':b.overrideAvailability??'inherit';$('capability-limitations').value=b.limitations??'';text('capability-validation','');this.key=key;text('capability-editor-title',`Evaluar ${b.name}`);$('capability-editor-title').tabIndex=-1;$('capability-editor-title').focus();}
  text('capability-base',`Revisión del incidente: ${s.editBase.revision}. ${describe(b)}. Perfil: ${availabilityLabels[b.organizationAvailability]}.`);
  text('capability-inactive',b.isActive?'Heredar usa el perfil vigente; Desconocida es una evaluación explícita, incluso cuando el perfil dice Disponible.':'La capacidad está inactiva y su estado efectivo es Desconocida. Solo puedes restablecer herencia, conservando la historia.');
  $('capability-availability').disabled=locked;for(const id of ['capability-limitations','capability-reason'])$(id).readOnly=locked;$('capability-save').disabled=locked;text('capability-save',saving?'Guardando evaluación…':'Guardar evaluación');
  const issue=s.conflict?'Cambió el incidente, el catálogo o el perfil organizacional. Tus campos se conservan; revisa el contexto antes de volver a evaluar.':s.uncertain?'No pudimos confirmar si la evaluación se guardó. Consulta las capacidades y el historial antes de volver a evaluarla. No se reenviará automáticamente.':s.errorStatus!==null?'No pudimos guardar la evaluación. Revisa los campos antes de intentarlo nuevamente.':'';
  text('capability-issue',issue);$('capability-issue').hidden=!issue;$('capability-compare').disabled=s.latestLoading;$('capability-reload').disabled=s.latestLoading;
  const latest=s.capabilityLatest;text('capability-comparison',s.latestLoading?'Consultando contexto actual…':s.latestError!==null?'No pudimos consultar el contexto actual.':latest?`Consulta actual · revisión del incidente ${latest.incidentRevision}. ${latest.capability?describe(latest.capability)+'. Limitaciones: '+(latest.capability.limitations??'Sin documentar'):'La capacidad ya no aparece en esta página; vuelve al listado actualizado.'} Tu revisión original permanece fija.`:'');
 }
}

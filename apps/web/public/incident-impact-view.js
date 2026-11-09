import { impactFields,impactLabels } from './incident-impact-api.js';
const $=id=>document.getElementById(id),text=(id,value)=>{$(id).textContent=value;};
export class IncidentImpactView{
 constructor(view){this.view=view;this.key='';
  $('detail-impact').addEventListener('click',()=>void view.controller.openImpact());
  $('impact-edit').addEventListener('click',()=>void view.controller.beginImpact());
  $('impact-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openImpact();});
  $('impact-compare').addEventListener('click',()=>void view.controller.impactLatest());
  $('impact-reload').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openImpact();});
  $('impact-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
  for(const field of [...Object.keys(impactFields),'reason'])$('cia-'+field).addEventListener('input',()=>{text('impact-validation','');$('cia-'+field).removeAttribute('aria-invalid');});
 }
 dirty(){const s=this.view.state;if(!s.impactEditing||!s.editBase)return false;return !!$('cia-reason').value||Object.keys(impactFields).some(field=>$('cia-'+field).value!==(s.editBase[field]??'unknown'));}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartará la evaluación CIA que aún no has guardado. ¿Quieres continuar?'));}
 async submit(){const s=this.view.state;if(s.phase!=='impact'||!s.impactEditing||s.conflict||s.uncertain)return;
  const fields={reason:$('cia-reason').value};let issue='',focus='cia-reason';
  for(const field of Object.keys(impactFields)){const value=$('cia-'+field).value;fields[field]=value==='unknown'?null:value;if(!['unknown','None','Low','Medium','High'].includes(value)){issue='Selecciona un nivel o Desconocido para cada dimensión.';focus='cia-'+field;}}
  if(!fields.reason.trim()||fields.reason.length>2000){issue='Explica el motivo de la evaluación, hasta 2000 caracteres.';focus='cia-reason';}
  if(!issue&&Object.keys(impactFields).every(field=>fields[field]===s.editBase[field]))issue='No has cambiado ninguna dimensión del impacto.';
  if(issue){text('impact-validation',issue);$(focus).setAttribute('aria-invalid','true');$(focus).focus();return;}
  await this.view.controller.saveImpact(fields);
 }
 render(s){const visible=['impact','saving-impact'].includes(s.phase),loading=s.phase==='loading-impact',saving=s.phase==='saving-impact',locked=saving||s.conflict||s.uncertain;
  $('incident-impact').hidden=!visible;$('detail-impact').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Evaluación de impacto CIA');text('incident-subtitle','Registra el impacto conocido en confidencialidad, integridad y disponibilidad.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando impacto y permisos vigentes…');}
  $('impact-form').hidden=!visible||!s.impactEditing;$('impact-conflict').hidden=!visible||!s.impactEditing||!(s.conflict||s.uncertain);
  if(!visible||!s.impactEditing){this.key='';$('impact-form').reset();for(const field of Object.keys(impactFields))$('cia-'+field).replaceChildren();for(const id of ['cia-reason',...Object.keys(impactFields).map(f=>'cia-'+f)])$(id).removeAttribute('aria-invalid');for(const id of ['impact-base','impact-validation','impact-issue','impact-comparison'])text(id,'');}
  if(!visible){text('impact-summary','');for(const field of Object.keys(impactFields))text('impact-current-'+field,'');return;}
  text('impact-summary',`${s.item.title} · revisión ${s.item.revision} · CIA ${s.item.isImpactAssessmentComplete?'completa':'pendiente de completar'}.`);
  for(const field of Object.keys(impactFields))text('impact-current-'+field,s.item[field]===null?'Desconocido / pendiente':impactLabels[s.item[field]]);
  $('impact-edit').hidden=s.impactEditing||['CLOSED','DISCARDED'].includes(s.item.status);$('impact-refresh').disabled=saving;
  if(!s.impactEditing)return;
  const key=[s.organization,s.editBase.id,s.editBase.revision].join('/');
  if(this.key!==key){$('impact-form').reset();for(const field of Object.keys(impactFields)){$('cia-'+field).replaceChildren(new Option('Desconocido / pendiente','unknown'),...Object.entries(impactLabels).map(([v,label])=>new Option(label,v)));$('cia-'+field).value=s.editBase[field]??'unknown';}this.key=key;$('impact-editor-title').tabIndex=-1;$('impact-editor-title').focus();}
  text('impact-base',`Revisión a confirmar: ${s.editBase.revision}. El motivo y las tres dimensiones quedarán en el historial.`);
  for(const field of Object.keys(impactFields))$('cia-'+field).disabled=locked;$('cia-reason').readOnly=locked;$('impact-save').disabled=locked;text('impact-save',saving?'Guardando evaluación…':'Guardar evaluación CIA');
  const issue=s.conflict?'El incidente cambió. Tus selecciones se conservan; consulta la versión actual antes de evaluar de nuevo.':s.uncertain?'No pudimos confirmar si se guardó la evaluación. Revisa el impacto y el historial antes de volver a enviarla. No se reenviará automáticamente.':s.errorStatus!==null?'No pudimos guardar la evaluación. Revisa los niveles y el motivo antes de intentarlo nuevamente.':'';
  text('impact-issue',issue);$('impact-issue').hidden=!issue;$('impact-compare').disabled=s.latestLoading;$('impact-reload').disabled=s.latestLoading;
  text('impact-comparison',s.latestLoading?'Consultando versión actual…':s.latestError!==null?'No pudimos consultar la versión actual.':s.latest?`Versión consultada · revisión ${s.latest.revision}: ${Object.entries(impactFields).map(([f,label])=>label+': '+(s.latest[f]===null?'Desconocido / pendiente':impactLabels[s.latest[f]])).join(' · ')}. La revisión original del formulario no se ha cambiado.`:'');
 }
}

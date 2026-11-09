import { contextFields,contextLabels,knownContext } from './incident-context-api.js';
const $=id=>document.getElementById(id),text=(id,value)=>{$(id).textContent=value;};
export class IncidentContextView{
 constructor(view){this.view=view;this.key='';
  $('detail-context').addEventListener('click',()=>void view.controller.openContext());
  $('context-edit').addEventListener('click',()=>void view.controller.beginContext());
  $('context-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openContext();});
  $('context-compare').addEventListener('click',()=>void view.controller.contextLatest());
  $('context-reload').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openContext();});
  $('context-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
  for(const field of [...Object.keys(contextFields),'reason'])$('ctx-'+field).addEventListener('input',()=>{text('context-validation','');$('ctx-'+field).removeAttribute('aria-invalid');});
 }
 dirty(){const s=this.view.state;if(!s.contextEditing||!s.editBase)return false;return !!$('ctx-reason').value||Object.keys(contextFields).some(field=>$('ctx-'+field).value!==(s.editBase[field]??'unknown'));}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartará la evaluación de contexto operativo que aún no has guardado. ¿Quieres continuar?'));}
 async submit(){const s=this.view.state;if(s.phase!=='context'||!s.contextEditing||s.conflict||s.uncertain)return;
  const fields={reason:$('ctx-reason').value};let issue='',focus='ctx-reason';
  for(const field of Object.keys(contextFields)){const value=$('ctx-'+field).value;fields[field]=value==='unknown'?null:value;if(value!=='unknown'&&!knownContext(field,value)){issue='Selecciona un nivel o Desconocido para cada dato.';focus='ctx-'+field;}}
  if(!fields.reason.trim()||fields.reason.length>2000){issue='Explica el motivo de la evaluación, hasta 2000 caracteres.';focus='ctx-reason';}
  if(!issue&&Object.keys(contextFields).every(field=>fields[field]===s.editBase[field]))issue='No has cambiado el alcance ni el impacto operativo.';
  if(issue){text('context-validation',issue);$(focus).setAttribute('aria-invalid','true');$(focus).focus();return;}
  await this.view.controller.saveContext(fields);
 }
 render(s){const visible=['context','saving-context'].includes(s.phase),loading=s.phase==='loading-context',saving=s.phase==='saving-context',locked=saving||s.conflict||s.uncertain;
  $('incident-context').hidden=!visible;$('detail-context').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Evaluación de contexto operativo');text('incident-subtitle','Registra el alcance conocido y cómo afecta la operación de la organización.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando contexto y permisos vigentes…');}
  $('context-form').hidden=!visible||!s.contextEditing;$('context-conflict').hidden=!visible||!s.contextEditing||!(s.conflict||s.uncertain);
  if(!visible||!s.contextEditing){this.key='';$('context-form').reset();for(const field of Object.keys(contextFields))$('ctx-'+field).replaceChildren();for(const id of ['ctx-reason',...Object.keys(contextFields).map(f=>'ctx-'+f)])$(id).removeAttribute('aria-invalid');for(const id of ['context-base','context-validation','context-issue','context-comparison'])text(id,'');}
  if(!visible){text('context-summary','');for(const field of Object.keys(contextFields))text('context-current-'+field,'');return;}
  text('context-summary',`${s.item.title} · revisión ${s.item.revision} · Contexto ${s.item.isContextAssessmentComplete?'completo':'pendiente de completar'}.`);
  for(const field of Object.keys(contextFields))text('context-current-'+field,s.item[field]===null?'Desconocido / pendiente':contextLabels[field][s.item[field]]);
  $('context-edit').hidden=s.contextEditing||['CLOSED','DISCARDED'].includes(s.item.status);$('context-refresh').disabled=saving;
  if(!s.contextEditing)return;
  const key=[s.organization,s.editBase.id,s.editBase.revision].join('/');
  if(this.key!==key){$('context-form').reset();for(const field of Object.keys(contextFields)){$('ctx-'+field).replaceChildren(new Option('Desconocido / pendiente','unknown'),...Object.entries(contextLabels[field]).map(([v,label])=>new Option(label,v)));$('ctx-'+field).value=s.editBase[field]??'unknown';}this.key=key;$('context-editor-title').tabIndex=-1;$('context-editor-title').focus();}
  text('context-base',`Revisión a confirmar: ${s.editBase.revision}. El motivo, el alcance y el impacto operativo quedarán en el historial.`);
  for(const field of Object.keys(contextFields))$('ctx-'+field).disabled=locked;$('ctx-reason').readOnly=locked;$('context-save').disabled=locked;text('context-save',saving?'Guardando evaluación…':'Guardar contexto operativo');
  const issue=s.conflict?'El incidente cambió. Tus selecciones se conservan; consulta la versión actual antes de evaluar de nuevo.':s.uncertain?'No pudimos confirmar si se guardó la evaluación. Revisa el contexto y el historial antes de volver a enviarla. No se reenviará automáticamente.':s.errorStatus!==null?'No pudimos guardar la evaluación. Revisa los niveles y el motivo antes de intentarlo nuevamente.':'';
  text('context-issue',issue);$('context-issue').hidden=!issue;$('context-compare').disabled=s.latestLoading;$('context-reload').disabled=s.latestLoading;
  text('context-comparison',s.latestLoading?'Consultando versión actual…':s.latestError!==null?'No pudimos consultar la versión actual.':s.latest?`Versión consultada · revisión ${s.latest.revision}: ${Object.entries(contextFields).map(([f,label])=>label+': '+(s.latest[f]===null?'Desconocido / pendiente':contextLabels[f][s.latest[f]])).join(' · ')}. La revisión original del formulario no se ha cambiado.`:'');
 }
}

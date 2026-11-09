import { classificationLabels,severityText,currentInputs } from './incident-severity-api.js';
import { severityLabels } from './home.js';
const $=id=>document.getElementById(id),text=(id,v)=>{$(id).textContent=v;};
export class IncidentSeverityView{
 constructor(view){this.view=view;this.key='';
  $('detail-severity-open').addEventListener('click',()=>void view.controller.openSeverity());
  $('severity-edit').addEventListener('click',()=>void view.controller.beginSeverity());
  $('severity-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openSeverity();});
  $('severity-compare').addEventListener('click',()=>void view.controller.severityLatest());
  $('severity-reload').addEventListener('click',()=>{if(!view.saving)void view.controller.openSeverity();});
  for(const [id,method] of [['severity-cia','openImpact'],['severity-context','openContext'],['severity-criticality','openCriticality']])$(id).addEventListener('click',()=>{if(this.confirmLeave())void view.controller[method]();});
  $('severity-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
  $('severity-reason').addEventListener('input',()=>{text('severity-validation','');$('severity-reason').removeAttribute('aria-invalid');});
 }
 dirty(){return this.view.state.severityEditing&&!!$('severity-reason').value;}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartará el motivo de reevaluación que aún no has guardado. ¿Quieres continuar?'));}
 async submit(){const s=this.view.state;if(s.phase!=='severity'||!s.severityEditing||s.conflict||s.uncertain)return;const reason=$('severity-reason').value;
  if(!reason.trim()||reason.length>2000){text('severity-validation','Explica el motivo de la reevaluación, hasta 2000 caracteres.');$('severity-reason').setAttribute('aria-invalid','true');$('severity-reason').focus();return;}
  await this.view.controller.saveSeverity({reason});
 }
 render(s){const visible=['severity','saving-severity'].includes(s.phase),loading=s.phase==='loading-severity',saving=s.phase==='saving-severity',locked=saving||s.conflict||s.uncertain;
  $('incident-severity').hidden=!visible;$('detail-severity-open').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Clasificación de severidad');text('incident-subtitle','Consulta la clasificación actual, sus entradas y el máximo histórico.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando severidad y permisos vigentes…');}
  $('severity-form').hidden=!visible||!s.severityEditing;$('severity-conflict').hidden=!visible||!s.severityEditing||!(s.conflict||s.uncertain);
  if(!visible||!s.severityEditing){this.key='';$('severity-form').reset();for(const id of ['severity-base','severity-validation','severity-issue','severity-comparison'])text(id,'');$('severity-reason').removeAttribute('aria-invalid');}
  $('severity-inputs').replaceChildren();if(!visible){for(const id of ['severity-summary','severity-current','severity-status','severity-maximum','severity-rule','severity-revision','severity-pending'])text(id,'');return;}
  const i=s.item,supported=i.severityRuleVersion===null||i.severityRuleVersion==='openirp-severity-v1';
  text('severity-summary',`${i.title} · revisión ${i.revision}.`);text('severity-current',severityText(i));text('severity-status',classificationLabels[i.classificationStatus]);text('severity-maximum',i.maximumSeverityReached===null?'Sin máximo clasificado':severityLabels[i.maximumSeverityReached]);text('severity-rule',i.severityRuleVersion??'Sin regla aplicada');text('severity-revision',i.severityAssessedAtRevision===null?'Sin cálculo registrado':`Calculada en revisión ${i.severityAssessedAtRevision}`);
  text('severity-pending',!supported?'La versión de regla registrada requiere revisión antes de reevaluar desde esta pantalla.':i.classificationStatus==='NotEvaluated'?'Este incidente requiere un primer cálculo explícito. No se asignan severidades retroactivas a eventos anteriores.':i.classificationStatus==='Pending'?'La clasificación permanece pendiente. Revisa las entradas desconocidas; el máximo histórico conserva las clasificaciones previas.':'La clasificación actual puede bajar al revisar las entradas; el máximo histórico se conserva.');
  for(const [label,value] of currentInputs(i)){const wrapper=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;wrapper.append(dt,dd);$('severity-inputs').append(wrapper);}
  $('severity-edit').hidden=s.severityEditing||!supported||['CLOSED','DISCARDED'].includes(i.status);text('severity-edit',i.classificationStatus==='NotEvaluated'?'Calcular primera severidad':'Reevaluar severidad');for(const id of ['severity-refresh','severity-cia','severity-context','severity-criticality'])$(id).disabled=saving;
  if(!s.severityEditing)return;const key=[s.organization,s.editBase.id,s.editBase.revision].join('/');if(this.key!==key){$('severity-form').reset();this.key=key;$('severity-editor-title').tabIndex=-1;$('severity-editor-title').focus();}
  text('severity-base',`Revisión a confirmar: ${s.editBase.revision}. Se usará la regla vigente del servidor; no puedes seleccionar manualmente una severidad.`);$('severity-reason').readOnly=locked;$('severity-save').disabled=locked;text('severity-save',saving?'Calculando…':'Confirmar cálculo de severidad');
  const issue=s.conflict?'Cambió el incidente o el contexto de clasificación. Tu motivo se conserva; revisa la versión actual antes de confirmar de nuevo.':s.uncertain?'No pudimos confirmar si se registró el cálculo. Consulta la clasificación y el historial antes de volver a evaluar. No se reenviará automáticamente.':s.errorStatus!==null?'No pudimos registrar el cálculo. Revisa el motivo y la regla antes de continuar.':'';
  text('severity-issue',issue);$('severity-issue').hidden=!issue;$('severity-compare').disabled=s.latestLoading;$('severity-reload').disabled=s.latestLoading;
  text('severity-comparison',s.latestLoading?'Consultando versión actual…':s.latestError!==null?'No pudimos consultar la versión actual.':s.latest?`Versión consultada · revisión ${s.latest.revision}: ${severityText(s.latest)}. Máximo histórico: ${s.latest.maximumSeverityReached===null?'Sin máximo clasificado':severityLabels[s.latest.maximumSeverityReached]}. La revisión original del formulario permanece fija.`:'');
 }
}

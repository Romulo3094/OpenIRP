import { criticalityLabels,criticalityText } from './incident-criticality-api.js';
const $=id=>document.getElementById(id),text=(id,v)=>{$(id).textContent=v;};
export class IncidentCriticalityView{
 constructor(view){this.view=view;this.key='';
  $('detail-criticality').addEventListener('click',()=>void view.controller.openCriticality());
  $('criticality-edit').addEventListener('click',()=>void view.controller.beginCriticality());
  $('criticality-refresh').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openCriticality();});
  $('criticality-assets').addEventListener('click',()=>{if(this.confirmLeave())void view.controller.openAssets();});
  $('criticality-compare').addEventListener('click',()=>void view.controller.criticalityLatest());
  $('criticality-reload').addEventListener('click',()=>{if(!view.saving)void view.controller.openCriticality();});
  $('criticality-form').addEventListener('submit',e=>{e.preventDefault();void this.submit();});
  for(const id of ['criticality-value','criticality-reason','criticality-justification'])$(id).addEventListener('input',()=>{text('criticality-validation','');$(id).removeAttribute('aria-invalid');});
 }
 dirty(){const s=this.view.state;return s.criticalityEditing&&s.editBase&&(!!$('criticality-reason').value||!!$('criticality-justification').value||$('criticality-value').value!==(s.editBase.assessedCriticality??'unknown'));}
 confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartará la evaluación de criticidad que aún no has guardado. ¿Quieres continuar?'));}
 async submit(){const s=this.view.state;if(s.phase!=='criticality'||!s.criticalityEditing||s.conflict||s.uncertain)return;
  const value=$('criticality-value').value,f={assessedCriticality:value==='unknown'?null:value,reason:$('criticality-reason').value,reevaluationJustification:$('criticality-justification').value||null};let issue='',field='criticality-reason';
  if(!f.reason.trim()||f.reason.length>2000)issue='Explica el motivo de la evaluación, hasta 2000 caracteres.';
  else if(!['unknown','NotApplicable','Low','Medium','High'].includes(value)){issue='Selecciona criticidad o Desconocida.';field='criticality-value';}
  else if(f.reevaluationJustification?.length>2000){issue='Usa hasta 2000 caracteres para justificar la reevaluación.';field='criticality-justification';}
  // Known current reductions can be checked here; the server also checks all reports and historical decisions.
  else if(f.assessedCriticality!==null&&['Low','Medium','High'].includes(s.editBase.assessedCriticality)&&['NotApplicable','Low','Medium','High'].indexOf(f.assessedCriticality)<['NotApplicable','Low','Medium','High'].indexOf(s.editBase.assessedCriticality)&&!f.reevaluationJustification?.trim()){issue='Justifica por separado la reducción de criticidad.';field='criticality-justification';}
  if(issue){text('criticality-validation',issue);$(field).setAttribute('aria-invalid','true');$(field).focus();return;}
  await this.view.controller.saveCriticality(f);
 }
 render(s){const visible=['criticality','saving-criticality'].includes(s.phase),loading=s.phase==='loading-criticality',saving=s.phase==='saving-criticality',locked=saving||s.conflict||s.uncertain;
  $('incident-criticality').hidden=!visible;$('detail-criticality').hidden=s.phase!=='detail';
  if(visible||loading){$('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;text('incident-title','Evaluación de criticidad');text('incident-subtitle','Evalúa la criticidad del incidente conservando la información original de los activos.');}
  if(loading){$('incident-feedback').hidden=false;text('incident-feedback','Consultando criticidad y permisos vigentes…');}
  $('criticality-form').hidden=!visible||!s.criticalityEditing;$('criticality-conflict').hidden=!visible||!s.criticalityEditing||!(s.conflict||s.uncertain);
  if(!visible||!s.criticalityEditing){this.key='';$('criticality-form').reset();$('criticality-value').replaceChildren();for(const id of ['criticality-base','criticality-validation','criticality-issue','criticality-comparison'])text(id,'');for(const id of ['criticality-value','criticality-reason','criticality-justification'])$(id).removeAttribute('aria-invalid');}
  if(!visible){for(const id of ['criticality-summary','criticality-current','criticality-assessment-revision'])text(id,'');return;}
  text('criticality-summary',`${s.item.title} · revisión ${s.item.revision}.`);text('criticality-current',criticalityText(s.item));text('criticality-assessment-revision',s.item.criticalityAssessedAtRevision===null?'Sin evaluación vigente; si cambió el contexto de activos, debes reevaluarla.':`Evaluación registrada en revisión ${s.item.criticalityAssessedAtRevision}.`);
  $('criticality-edit').hidden=s.criticalityEditing||['CLOSED','DISCARDED'].includes(s.item.status);$('criticality-refresh').disabled=saving;$('criticality-assets').disabled=saving;
  if(!s.criticalityEditing)return;const key=[s.organization,s.editBase.id,s.editBase.revision].join('/');
  if(this.key!==key){$('criticality-form').reset();$('criticality-value').replaceChildren(new Option('Desconocida / pendiente','unknown'),...Object.entries(criticalityLabels).map(([value,label])=>new Option(label,value)));$('criticality-value').value=s.editBase.assessedCriticality??'unknown';this.key=key;$('criticality-editor-title').tabIndex=-1;$('criticality-editor-title').focus();}
  text('criticality-base',`Revisión a confirmar: ${s.editBase.revision}. Criticidad vigente: ${criticalityText(s.editBase)}.`);
  $('criticality-value').disabled=locked;for(const id of ['criticality-reason','criticality-justification'])$(id).readOnly=locked;$('criticality-save').disabled=locked;text('criticality-save',saving?'Guardando evaluación…':'Guardar criticidad');
  const issue=s.conflict?'Cambió el incidente o su contexto de activos. Tus campos se conservan; revisa la versión actual antes de evaluar de nuevo.':s.uncertain?'No pudimos confirmar el resultado. Revisa la criticidad y el historial antes de volver a evaluar; no se reenviará automáticamente.':s.errorStatus===400?'Revisa el nivel, el motivo y la justificación de reevaluación. Reducir una criticidad reportada o anterior, o declarar No aplica con activos, requiere justificación separada.':s.errorStatus!==null?'No pudimos guardar la evaluación. Revisa los datos antes de continuar.':'';
  text('criticality-issue',issue);$('criticality-issue').hidden=!issue;$('criticality-compare').disabled=s.latestLoading;$('criticality-reload').disabled=s.latestLoading;
  text('criticality-comparison',s.latestLoading?'Consultando versión actual…':s.latestError!==null?'No pudimos consultar la versión actual.':s.latest?`Versión consultada · revisión ${s.latest.revision}: ${criticalityText(s.latest)}. ${s.latest.criticalityAssessedAtRevision===null?'Sin evaluación vigente.':'Evaluada en revisión '+s.latest.criticalityAssessedAtRevision+'.'} La revisión original del formulario permanece fija.`:'');
 }
}

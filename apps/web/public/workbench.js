import { mountIncidentReport } from './incident-report.js';
import { statusLabels } from './home.js';

const tones={pending:['clock','Pendiente'],active:['play','En curso'],success:['check','Realizado'],review:['eye','En revisión'],omitted:['skip','Omitido'],muted:['minus','Cancelado'],danger:['alert','Bloqueado'],unknown:['help','Por revisar']};
const svgNamespace='http://www.w3.org/2000/svg';
/** Icono decorativo del sprite de index.html; el texto del control conserva el significado. */
export function icon(name){const svg=document.createElementNS(svgNamespace,'svg');svg.setAttribute('class','ux-icon');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');const use=document.createElementNS(svgNamespace,'use');use.setAttribute('href','#icon-'+name);svg.append(use);return svg;}
/** Etiqueta de navegación con flecha decorativa: el nombre accesible queda sin símbolos. */
export function arrowLabel(button,label,direction){const arrow=icon(direction==='previous'?'arrow-left':'arrow-right');button.replaceChildren(...(direction==='previous'?[arrow,' '+label]:[label+' ',arrow]));}
const families={pending:['MEDIUM','MEDIO','MEDIA','PENDING','REGISTERED','DRAFT','UNKNOWN','UNKNOWN / PENDING','PENDIENTE','PENDIENTE DE EVALUAR','DESCONOCIDO / PENDIENTE','BORRADOR','REGISTRADO','SIN CLASIFICACIÓN PREVIA'],active:['IN_PROGRESS','IN_RESPONSE','UNDER_EVALUATION','EN CURSO','EN RESPUESTA','EN EVALUACIÓN'],success:['AUTHORIZED','READY','VALID','VIGENTE','LOW','BAJO','BAJA','NONE','SIN IMPACTO CONSTATADO','COMPLETED','APPROVED','ACCEPTED','CLOSED','RESOLVED','ACTIVE','AVAILABLE','PUBLISHED','CLASSIFIED','COMPLETADA','COMPLETADO','FINALIZADA','APROBADA','APROBADO','ACEPTADA','ACEPTADO','CERRADO','RESUELTO','ACTIVA','ACTIVO','DISPONIBLE','PUBLICADA','PUBLICADO','CLASIFICADO'],review:['IN_REVIEW','PENDING_REVIEW','EN REVISIÓN','ESPERANDO APROBACIÓN'],omitted:['SKIPPED','OMITIDA','OMITIDO'],muted:['EXPIRED','CADUCADA','CADUCADO','INVALIDATED','INVALIDADA','SUPERSEDED','STALE','NOT_REQUIRED','CANCELLED','WITHDRAWN','ARCHIVED','RETIRED','REVOKED','SUSPENDED','INACTIVE','DISCARDED','CANCELADA','CANCELADO','RETIRADA','RETIRADO','ARCHIVADA','ARCHIVADO','REVOCADA','REVOCADO','SUSPENDIDA','SUSPENDIDO','INACTIVO','DESCARTADO','NO VIGENTE','HISTÓRICA'],danger:['BLOCKED','REJECTED','INVALID','UNAVAILABLE','CRITICAL','HIGH','BLOQUEADA','BLOQUEADO','RECHAZADA','RECHAZADO','INVÁLIDA','NO DISPONIBLE','CRÍTICA','CRÍTICO','ALTA','ALTO'],unknown:['UNKNOWN','DESCONOCIDO','DESCONOCIDA','SIN EVALUAR']};
export function statusTone(value){const key=String(value??'').trim().toUpperCase();return Object.keys(families).find(k=>families[k].includes(key))??'unknown';}
export function badge(value,label=value){const tone=statusTone(value),span=document.createElement('span');span.className='status-badge tone-'+tone;span.append(icon(tones[tone][0]),document.createTextNode(label));return span;}
export function incidentSteps(item,state={}){
 const complete=flag=>flag?'Completado':'Pendiente';
 return [
 ['Registro','summary','detail',item.id?'Completado':'Pendiente'],
 ['Activos','detail-assets','assets',state.journey?.stages.assets??(state.assets?.length?'Registrados':'Por revisar')],
 ['Capacidades','detail-capabilities','capabilities',state.journey?.stages.capabilities??'Por revisar'],
 ['Impacto CIA','detail-impact','impact',complete(item.isImpactAssessmentComplete)],
 ['Contexto','detail-context','context',complete(item.isContextAssessmentComplete)],
 ['Criticidad','detail-criticality','criticality',complete(item.isCriticalityAssessmentComplete)],
 ['Severidad','detail-severity-open','severity',item.severity?'Completado':'Pendiente'],
 ['Respuesta y tareas','detail-executions','executions',state.journey?.stages.executions??(item.status==='IN_RESPONSE'?'En curso':state.executionRun?.status==='COMPLETED'?'Completado':'Por revisar')],
 ['Evidencias','detail-evidence','evidence',state.journey?.stages.evidence??'Por revisar'],
 ['IA supervisada','detail-ai-summary','ai','Opcional'],
 ['Resolución','detail-workflow','workflow',['RESOLVED','CLOSED'].includes(item.status)?'Completado':'Pendiente'],
 ['Riesgo residual','detail-risk','risk',state.journey?.stages.risk??(state.readiness?.riskReview?.acceptanceCurrent?'Aceptado':'Por revisar')],
 ['Cierre','detail-closure','closure',item.status==='CLOSED'?'Completado':'Pendiente']
 ];
}
export function recommendedTaskId(run){
 const tasks=[...run.tasks].sort((a,b)=>a.position-b.position);
 const terminal=new Set(['COMPLETED','SKIPPED','CANCELLED']);
 const pending=tasks.filter(t=>!terminal.has(t.status));
 const done=new Set(tasks.filter(t=>t.status==='COMPLETED').map(t=>t.id));
 return (pending.find(t=>t.status==='IN_PROGRESS')??pending.find(t=>run.dependencies.filter(e=>e.successorTaskId===t.id).every(e=>done.has(e.predecessorTaskId)))??pending[0])?.id??tasks[0]?.id;
}
export function phaseKey(phase){const key=phase.replace(/^(loading|saving)-/,'').split('-')[0];return key==='capability'?'capabilities':key;}
export function groupActions(root){
 const groups=[['Evaluar',['detail-assets','detail-capabilities','detail-impact','detail-context','detail-criticality','detail-severity-open']],['Responder',['detail-executions','detail-evidence','detail-ai-summary','detail-ai-proposal']],['Resolver y cerrar',['detail-workflow','detail-risk','detail-closure']],['Administrar el registro',['detail-edit','detail-assign','detail-refresh']]];
 for(const [title,ids] of groups){const section=document.createElement('section');const heading=document.createElement('h3');heading.textContent=title;const actions=document.createElement('div');actions.className='incident-actions';for(const id of ids){const item=document.getElementById(id);if(item)actions.append(item);}section.append(heading,actions);root.append(section);}
}
let view,nav,progress,previous,next,detailStatus,advance=null,owner='',focusedPhase='';
let journeyEpoch=0;const journeyCache=new Map();const journeyPending=new Set();
export function validateJourney(data,item){
 if(data?.organizationId!==item.organizationId||data.incidentId!==item.id||data.revision!==item.revision||!Number.isFinite(Date.parse(data.checkedAt))||!data.stages||['assets','capabilities','evidence','risk','executions'].some(k=>typeof data.stages[k]!=='string'||data.stages[k].length>40))throw new Error('Diagnóstico desactualizado.');return data;
}
function hydrateJourney(state,role){
 const item=state.item,key=item.organizationId+'/'+item.id+'/'+item.revision+'/'+role,entry=journeyCache.get(key);
 if(!journeyPending.has(key)&&(!entry||Date.now()-entry.loadedAt>30000)&&!view.saving&&!/^(loading|saving)/.test(state.phase)){
  const epoch=journeyEpoch;journeyPending.add(key);
  void view.controller.api.request(`/api/organizations/${item.organizationId}/incidents/${item.id}/journey`).then(data=>{
   validateJourney(data,item);if(epoch===journeyEpoch)journeyCache.set(key,{data,loadedAt:Date.now()});
  }).catch(()=>{if(epoch===journeyEpoch)journeyCache.set(key,{loadedAt:Date.now()});}).finally(()=>{
   journeyPending.delete(key);if(epoch===journeyEpoch&&view.state.item?.id===item.id&&view.state.item?.organizationId===item.organizationId&&view.state.item?.revision===item.revision)syncWorkbench({state:view.state,saving:view.saving,role});
  });
 }
 return entry?.data;
}

const go=target=>{if(!view?.state.item||!view.leaveConfirmed())return;if(target==='summary')void view.open(view.state.item.id);else {const source=document.getElementById(target);if(source&&!source.disabled)source.click();}};
export function mountWorkbench(incidentView){
 view=incidentView;mountIncidentReport(view);document.getElementById("detail-refresh").addEventListener("click",()=>{journeyCache.clear();});
 const existing=document.querySelector('.ux-actions .incident-actions');if(existing){const grouped=document.createElement('div');grouped.className='action-groups';groupActions(grouped);if(existing.children.length){const other=document.createElement('section');const h=document.createElement('h3');h.textContent='Otras acciones';other.append(h,...existing.children);grouped.append(other);}existing.replaceWith(grouped);}
 const journey=document.getElementById('ux-journey');
 const title=document.createElement('h2');title.textContent='Recorrido del incidente';title.className='journey-title';
 progress=document.createElement('p');progress.className='journey-progress';progress.setAttribute('role','status');
 nav=document.createElement('ol');nav.className='journey-steps';nav.setAttribute('aria-label','Pasos del incidente');
 const bar=document.createElement('div');bar.className='journey-controls';previous=document.createElement('button');next=document.createElement('button');previous.type=next.type='button';previous.className='secondary';next.className='primary';bar.append(previous,next);
 journey.prepend(title,progress,nav,bar);
 for(const el of journey.querySelectorAll(':scope > nav'))el.classList.add('legacy-navigation');
 const urgent=document.createElement('button');urgent.type='button';urgent.textContent='Ir a respuesta urgente';urgent.className='secondary';urgent.addEventListener('click',()=>go('detail-executions'));
 // Saltos (volver, urgencia) a la izquierda y avance del recorrido a la derecha, para no confundir ambos grupos.
 const jumps=document.createElement('div');jumps.className='journey-jumps';const crumb=document.getElementById('ux-incident-back');if(crumb)jumps.append(crumb);jumps.append(urgent);
 const pager=document.createElement('div');pager.className='journey-pager';pager.append(previous,next);bar.replaceChildren(jumps,pager);
 detailStatus=document.createElement('p');detailStatus.setAttribute('aria-live','polite');document.getElementById('detail-title').after(detailStatus);
 const forms={ 'asset-form':'assets','capability-form':'capabilities','impact-form':'impact','context-form':'context','criticality-form':'criticality','severity-form':'severity'};
 for(const [id,phase] of Object.entries(forms)){
  const form=document.getElementById(id);if(!form)continue;
  const b=document.createElement('button');b.type='button';b.className='primary save-continue';b.textContent='Guardar y continuar';
  b.addEventListener('click',()=>{if(view.saving)return;advance={owner:owner,phase,revision:view.state.item.revision};form.requestSubmit();});
  // Guardar (queda en la sección) y Guardar y continuar (avanza) en una fila: el que avanza es el principal.
  const save=form.querySelector('button[type=submit]'),row=document.createElement('div');row.className='form-actions';if(save){save.classList.replace('primary','secondary');save.before(row);row.append(save);}else form.append(row);arrowLabel(b,'Guardar y continuar','next');row.append(b);
  form.addEventListener('input',()=>{advance=null;});
 }
 const legend=document.createElement('details');legend.className='status-legend';const summary=document.createElement('summary');summary.textContent='Significado de los estados';legend.append(summary);for(const label of ['Pendiente','En curso','Completado','En revisión','Omitido','Cancelado','Bloqueado','Por revisar'])legend.append(badge(label));journey.append(legend);
 // Decorate only exact, known status labels, never instructions or arbitrary substrings.
 const observer=new MutationObserver(records=>{for(const record of records){const el=record.target.nodeType===3?record.target.parentElement:record.target;decorate(el);}});
 observer.observe(document.getElementById('home-view'),{subtree:true,childList:true,characterData:true});
 decorate(document.getElementById('home-view'));
}
function decorate(root){
 if(!root?.querySelectorAll)return;
 const nodes=[root,...root.querySelectorAll('dd,td,.status-text')];
 for(const el of nodes){if(!el.matches?.('dd,td,.status-text')||el.closest('.status-badge')||el.querySelector('button,a,input,select,textarea,.status-badge')||el.children.length)continue;const label=el.textContent.trim();if(Object.values(families).some(values=>values.includes(label.toUpperCase())))el.replaceChildren(badge(label));}
}
export function syncWorkbench({state,saving,role}){
 if(!view||!state.item||!nav){journeyEpoch++;journeyCache.clear();journeyPending.clear();return;}view.reportRole=role;
 const journey=hydrateJourney(state,role);if(journey)state={...state,journey};
 const id=state.item.organizationId+'/'+state.item.id;if(owner!==id){advance=null;owner=id;}
 const steps=incidentSteps(state.item,state);const phase=phaseKey(state.phase);if(phase!==focusedPhase){focusedPhase=phase;queueMicrotask(()=>document.getElementById('incident-title')?.focus());}let current=steps.findIndex(step=>step[2]===phase);if(current<0)current=0;
 const fragment=document.createDocumentFragment();
 let previousTone=null;
 steps.forEach(([label,target,key,status],index)=>{const li=document.createElement('li');const tone=statusTone(status);li.dataset.tone=tone;if(previousTone)li.dataset.previous=previousTone;previousTone=tone;const b=document.createElement('button');b.type='button';b.disabled=saving;b.className='journey-step';if(index===current)b.setAttribute('aria-current','step');
  const marker=document.createElement('span');marker.className='journey-marker';marker.setAttribute('aria-hidden','true');if(tone==='success')marker.append(icon('check'));else marker.textContent=String(index+1);
  const name=document.createElement('span');name.className='journey-label';const number=document.createElement('span');number.className='visually-hidden';number.textContent=(index+1)+'. ';name.append(number,label);
  const state=document.createElement('span');state.className='journey-status journey-status-'+tone;state.textContent=status;
  b.append(marker,name,state);b.addEventListener('click',()=>go(target));li.append(b);fragment.append(li);});nav.replaceChildren(fragment);
 const active=nav.children[current];if(active&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=Math.max(0,active.offsetLeft-(nav.clientWidth-active.offsetWidth)/2);
 progress.textContent=(journey?`Diagnóstico consultado a las ${new Date(journey.checkedAt).toLocaleTimeString('es-CL')}. `: '')+`Paso ${current+1} de ${steps.length}: ${steps[current][0]}. «Por revisar» indica que falta consultar el diagnóstico; visitar una sección no certifica su finalización.`;
 arrowLabel(previous,steps[current-1]?.[0]??'Registro','previous');previous.disabled=saving||current===0;previous.onclick=()=>go(steps[current-1][1]);
 if(current===steps.length-1)next.textContent='Consultar cierre';else arrowLabel(next,steps[current+1][0],'next');next.disabled=saving;next.onclick=()=>go(steps[Math.min(current+1,steps.length-1)][1]);
 detailStatus.replaceChildren(badge(state.item.status,statusLabels[state.item.status]??state.item.status));
 for(const b of document.querySelectorAll('.save-continue'))b.disabled=saving||role==='Viewer';
 if(advance&&advance.owner===owner&&phase===advance.phase&&state.item.revision>advance.revision&&state.savedMessage&&!saving){advance=null;queueMicrotask(()=>go(steps[Math.min(current+1,steps.length-1)][1]));}
}

import { controlDetail, controlText } from './playbook-controls.js';
import { pageSizeControl, tablePageSummary } from './home.js';

export function comparePlaybookContent(before,after){
 const result=[];const add=(label,a,b)=>{if(JSON.stringify(a??null)!==JSON.stringify(b??null))result.push({label,before:a??null,after:b??null});};
 const labels={title:'Título',categoryId:'Categoría',objective:'Objetivo',instructions:'Instrucciones'};
 for(const key of Object.keys(labels))add(labels[key],before[key],after[key]);
 const steps=v=>new Map(v.steps.map(s=>[s.code,s]));const a=steps(before),b=steps(after);
 const fields={position:'Orden',phase:'Fase',instructions:'Instrucciones',isRequired:'Obligatoria',requiresApproval:'Requiere aprobación',requiresEvidence:'Requiere evidencia'};
 for(const code of new Set([...a.keys(),...b.keys()])){
  const left=a.get(code),right=b.get(code);if(!left||!right){add('Paso '+code,left,right);continue;}
  for(const [field,label]of Object.entries(fields))add('Paso '+code+' · '+label,left[field],right[field]);
  const controls=step=>step.controls?.length?step.controls.map(c=>controlText(c)+' '+controlDetail(c)).join('\n'):'Ninguno';
  add('Paso '+code+' · Controles obligatorios',controls(left),controls(right));
 }
 const dependencies=v=>new Set(v.dependencies.map(d=>d.predecessorCode+' → '+d.successorCode));const da=dependencies(before),db=dependencies(after);
 for(const edge of new Set([...da,...db]))add('Dependencia '+edge,da.has(edge)?'Presente':'Ausente',db.has(edge)?'Presente':'Ausente');
 const requirements=v=>new Map(v.requirements.map(r=>[r.capabilityId+'/'+(r.stepCode??'general'),r.level]));const ra=requirements(before),rb=requirements(after);
 for(const key of new Set([...ra.keys(),...rb.keys()]))add('Capacidad '+key,ra.get(key),rb.get(key));
 return result;
}
export function renderComparison(container,rows,beforeNumber,afterNumber){
 const details=document.createElement('details');details.open=true;const summary=document.createElement('summary');summary.textContent=`Comparación de versión ${beforeNumber} → ${afterNumber}`;summary.tabIndex=0;details.append(summary);
 if(!rows.length){const p=document.createElement('p');p.textContent='Sin diferencias de contenido, pasos, controles, dependencias ni capacidades.';details.append(p);}
 else{
  const table=document.createElement('table');table.className='comparison-table';
  const caption=document.createElement('caption');caption.textContent='Diferencias de contenido; no cambia ninguna versión.';table.append(caption);
  const header=document.createElement('tr');for(const label of ['Elemento','Antes','Después']){const th=document.createElement('th');th.scope='col';th.textContent=label;header.append(th);}
  const head=document.createElement('thead');head.append(header);table.append(head);const body=document.createElement('tbody');table.append(body);
  const region=document.createElement('div');region.className='table-scroll';region.tabIndex=0;region.setAttribute('role','region');region.setAttribute('aria-label','Diferencias entre versiones');region.append(table);
  const footer=document.createElement('div');footer.className='panel-footer table-footer';
  const status=document.createElement('span');status.setAttribute('role','status');
  let skip=0,limit=5;
  const size=pageSizeControl('Diferencias por página',limit,value=>{limit=value;skip=0;draw();});
  const previous=document.createElement('button'),next=document.createElement('button');
  for(const button of [previous,next]){button.type='button';button.className='secondary';}
  previous.textContent='Página anterior de diferencias';next.textContent='Página siguiente de diferencias';
  previous.addEventListener('click',()=>{skip=Math.max(0,skip-limit);draw();});
  next.addEventListener('click',()=>{if(skip+limit<rows.length){skip+=limit;draw();}});
  const navigation=document.createElement('nav');navigation.className='pagination';navigation.setAttribute('aria-label','Páginas de diferencias');navigation.append(previous,next);
  function draw(){
   body.replaceChildren();const visible=rows.slice(skip,skip+limit);
   for(const row of visible){const tr=document.createElement('tr');for(const value of [row.label,row.before,row.after]){const td=document.createElement('td');td.textContent=value===null?'No definido':typeof value==='object'?JSON.stringify(value,null,2):typeof value==='boolean'?(value?'Sí':'No'):String(value);tr.append(td);}body.append(tr);}
   status.textContent=tablePageSummary(skip,limit,visible.length,rows.length);previous.disabled=skip===0;next.disabled=skip+limit>=rows.length;region.scrollTop=0;
  }
  footer.append(status,size.element,navigation);details.append(region,footer);draw();
 }
 container.append(details);summary.focus();
}
export function incidentChanges(before,after){
 if(!before||after.revision!==before.revision+1)return[];
 const fields={title:'Título',description:'Descripción',status:'Estado',assignedMembershipId:'Responsable',categoryId:'Categoría',confidentialityImpact:'Confidencialidad',integrityImpact:'Integridad',availabilityImpact:'Disponibilidad',scope:'Alcance',operationalImpact:'Impacto operativo',assessedCriticality:'Criticidad',severity:'Severidad',maximumSeverityReached:'Máximo histórico',resolution:'Resolución',closureReview:'Decisión de cierre'};
 return Object.entries(fields).filter(([key])=>JSON.stringify(before[key]??null)!==JSON.stringify(after[key]??null)).map(([key,label])=>({label,before:before[key]??null,after:after[key]??null}));
}
export function enhanceIncidentHistory(events){
 const container=document.getElementById('incident-history')??document.getElementById('history-list');if(!container)return;
 const entries=[...container.children];for(let i=1;i<Math.min(entries.length,events.length);i++){
  const rows=incidentChanges(events[i-1],events[i]);if(!rows.length)continue;const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Ver cambios de esta revisión';details.append(summary);const dl=document.createElement('dl');for(const row of rows){const dt=document.createElement('dt');dt.textContent=row.label;const dd=document.createElement('dd');const text=v=>v===null?'Sin evaluar / no definido':typeof v==='object'?JSON.stringify(v):String(v);dd.textContent='Antes: '+text(row.before)+' → Después: '+text(row.after);dl.append(dt,dd);}details.append(dl);entries[i].append(details);
 }
}

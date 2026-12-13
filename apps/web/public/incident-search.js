import { isUuid,statusLabels,severityLabels } from './home.js';

const allowed=new Set(['text','status','severity','assignedMembershipId','mine','from','to','sort','skip','limit']);
export function validSearchParams(params){
 for(const [key,value] of params){
  if(!allowed.has(key)||params.getAll(key).length!==1)return false;
  if(key==='text'&&(value.length>100||/[\x00-\x1f]/.test(value)))return false;
  if(key==='status'&&!Object.hasOwn(statusLabels,value))return false;
  if(key==='severity'&&!['Pending',...Object.keys(severityLabels)].includes(value))return false;
  if(key==='assignedMembershipId'&&!isUuid(value))return false;
  if(key==='mine'&&!['true','false'].includes(value))return false;
  if(key==='sort'&&!['recent','oldest','urgent'].includes(value))return false;
  if(['skip','limit'].includes(key)&&(!/^(0|[1-9][0-9]*)$/.test(value)||Number(value)>(key==='skip'?1000000:100)||(key==='limit'&&Number(value)<1)))return false;
  if(['from','to'].includes(key)&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value)||!Number.isFinite(Date.parse(value))))return false;
 }
 return !(params.has('from')&&params.has('to')&&Date.parse(params.get('from'))>Date.parse(params.get('to')));
}
export async function searchIncidents(api,organization,skip=0,filters={}){
 if(!isUuid(organization)||!Number.isSafeInteger(skip)||skip<0)throw new Error('Consulta inválida.');
 const limit=filters.limit??50;
 if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw new Error('Tamaño de página inválido.');
 const params=new URLSearchParams();
 for(const [key,value] of Object.entries(filters))if(value!==''&&value!==false&&value!=null)params.set(key,String(value));
 params.set('skip',String(skip));params.set('limit',String(limit));if(!validSearchParams(params))throw new Error('Filtros inválidos.');
 const page=await api.request(`/api/organizations/${organization}/incidents/search?${params}`);
 const totals=page?.totals;
 if(page?.organizationId!==organization||!Array.isArray(page.items)||page.items.length>limit||
    !(page.nextSkip===null||(page.nextSkip===skip+limit&&page.nextSkip<=1000000&&page.items.length===limit))||
    !totals||['count','open','urgent','pending'].some(k=>!Number.isSafeInteger(totals[k])||totals[k]<0)||
    totals.open>totals.count||totals.urgent>totals.open||totals.pending>totals.count||totals.count<page.items.length||
    new Set(page.items.map(i=>i.id)).size!==page.items.length||page.items.some(i=>!isUuid(i.id)||i.organizationId!==organization||typeof i.title!=='string'||!Object.hasOwn(statusLabels,i.status)||!['Low','Medium','High','Critical',null].includes(i.severity)||!Number.isFinite(Date.parse(i.createdAt))))throw new Error('Respuesta de búsqueda inválida.');
 return page;
}
export function mountIncidentSearch(home){
 const host=document.getElementById('home-overview');const form=document.createElement('form');form.className='search-filters';form.setAttribute('aria-label','Buscar incidentes de la organización');
 const fields={};
 function field(key,label,options,type='text'){
  const wrapper=document.createElement('label');wrapper.textContent=label;const input=document.createElement(options?'select':'input');input.name=key;
  if(options)for(const [value,title]of Object.entries(options)){const opt=document.createElement('option');opt.value=value;opt.textContent=title;input.append(opt);}else input.type=type;
  fields[key]=input;wrapper.append(input);form.append(wrapper);return input;
 }
 field('text','Texto del incidente').maxLength=100;
 field('status','Estado',{'':'Todos',...statusLabels});field('severity','Severidad',{'':'Todas',Pending:'Pendiente',...severityLabels});
 field('from','Desde (fecha local)',null,'date');field('to','Hasta (fecha local)',null,'date');
 field('sort','Orden',{recent:'Más recientes',oldest:'Más antiguos',urgent:'Mayor severidad'});
 field('mine','Asignados a mí',null,'checkbox').parentElement.className='search-check';fields.text.parentElement.className='search-text';
 const submit=document.createElement('button');submit.type='submit';submit.className='primary';submit.textContent='Buscar en la organización';
 const reset=document.createElement('button');reset.type='reset';reset.className='secondary';reset.textContent='Limpiar filtros';
 const actions=document.createElement('div');actions.className='search-actions';actions.append(reset,submit);
 const error=document.createElement('p');error.setAttribute('role','alert');error.hidden=true;form.append(actions,error);
 form.addEventListener('submit',e=>{e.preventDefault();const filters={};for(const [k,input]of Object.entries(fields)){let value=input.type==='checkbox'?input.checked:input.value;if(value&&['from','to'].includes(k))value=new Date(value+(k==='from'?'T00:00:00':'T23:59:59.999')).toISOString();filters[k]=value;}error.hidden=true;void home.filter(filters).catch(()=>{error.textContent='Revisa los filtros y selecciona una organización.';error.hidden=false;});});
 form.addEventListener('reset',()=>{error.hidden=true;void home.filter({});});
 document.getElementById('organization-select').addEventListener('change',()=>{for(const input of Object.values(fields)){if(input.type==='checkbox')input.checked=false;else if(input.name==='sort')input.value='recent';else input.value='';}error.hidden=true;});
 host.querySelector('#home-data').before(form);
}

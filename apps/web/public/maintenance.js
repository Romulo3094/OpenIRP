import { isUuid, incidentPageSizes, pageSizeControl, tablePageSummary } from './home.js';
import { badge } from './workbench.js';

export const assetKinds={Server:'Servidor',Workstation:'Estación de trabajo',CloudService:'Servicio en la nube',Account:'Cuenta',Application:'Aplicación',NetworkDevice:'Dispositivo de red',CriticalService:'Servicio crítico',Other:'Otro'};
const criticalities={Low:'Baja',Medium:'Media',High:'Alta'};
const availability={Unknown:'Desconocida',Available:'Disponible',Unavailable:'No disponible'};
export function maintenancePath(kind,org){
 if(['incident-categories','capabilities-catalog'].includes(kind))return '/api/catalogs/'+(kind==='capabilities-catalog'?'capabilities':kind);
 if(!isUuid(org)||!['assets','capabilities'].includes(kind))throw new Error('Selecciona una organización autorizada.');
 return '/api/organizations/'+org+'/'+kind;
}
export function validateMaintenancePage(page,kind,org,skip,limit=50){
 if(!Number.isSafeInteger(limit)||limit<1||limit>100||!Array.isArray(page?.items)||page.items.length>limit||!(page.nextSkip===null||(page.nextSkip===skip+limit&&page.nextSkip<=1000000&&page.items.length===limit)))throw new Error('Respuesta de listado inválida.');
 const ids=new Set();
 for(const row of page.items){const id=row.id??row.capabilityId;if(!isUuid(id)||ids.has(id)||!Number.isSafeInteger(row.revision)||row.revision<0||typeof row.name!=='string')throw new Error('Registro inválido.');ids.add(id);if(kind==='assets'&&row.organizationId!==org)throw new Error('El activo no pertenece a esta organización.');}
 return page;
}
export function confirmMaintenanceReceipt(result,kind,body,row,org){
 if(kind==='accounts'){if(result!==null)throw new Error('Respuesta de cuenta no confirmada.');return;}
 const id=result?.id??result?.capabilityId;
 if(!isUuid(id)||result.revision!==(row?row.revision+1:1)||(row&&id!==(row.id??row.capabilityId)))throw new Error('Revisión de guardado no confirmada.');
 const fields=kind==='capabilities'?['availability','notes']:kind==='assets'?['name','kind','criticality','description']:['name','category','description'];
 if(fields.some(key=>result[key]!==body[key]))throw new Error('Los datos guardados no coinciden.');
 if(kind==='assets'&&(result.organizationId!==org||result.status!==(body.status??'Active')))throw new Error('Activo fuera del ámbito solicitado.');
 if(!['assets','capabilities'].includes(kind)&&(result.code!==(row?.code??body.code)||result.isActive!==(body.isActive??true)))throw new Error('Catálogo no confirmado.');
}
const node=(tag,text,css)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(css)el.className=css;return el;};
const button=(text,action,css='secondary')=>{const el=node('button',text,css);el.type='button';el.addEventListener('click',action);return el;};
export class MaintenanceView{
 constructor(api,{changed,expired,openPublic,openOrganizations,canLeave}){
  Object.assign(this,{api,changed,expired,openPublic,openOrganizations,canLeave});this.generation=0;this.busy=false;this.clear();
  this.root=node('section');this.root.id='maintenance-workspace';this.root.hidden=true;this.root.setAttribute('aria-labelledby','maintenance-title');
  const h=node('h1','Mantenedores');h.id='maintenance-title';h.tabIndex=-1;
  this.hint=node('p');this.tabs=node('nav',undefined,'maintenance-tabs');this.tabs.setAttribute('aria-label','Mantenedores disponibles');
  this.feedback=node('p');this.feedback.setAttribute('role','status');this.feedback.tabIndex=-1;
  this.commands=node('div',undefined,'maintenance-actions');this.content=node('div');this.form=node('form',undefined,'maintenance-form');this.form.id='maintenance-form';this.form.hidden=true;
  this.form.addEventListener('input',()=>this.dirty=true);this.form.addEventListener('submit',e=>{e.preventDefault();void this.save();});
  this.root.append(h,this.hint,this.tabs,this.feedback,this.commands,this.form,this.content);document.querySelector('.home-content').append(this.root);
 }
 clear(){this.generation++;this.kind=null;this.rows=[];this.nextSkip=null;this.skip=0;this.pageLimit=incidentPageSizes[0];this.searchText='';this.dirty=false;this.editing=null;this.signature='';this.busy=false;this.frozen=false;if(this.form){this.form.replaceChildren();this.form.hidden=true;this.content.replaceChildren();}this.markTab();}
 setContext(context,org){this.invitationPanel?.sync(context,org);const signature=JSON.stringify([context?.userId,org,context?.canCreateOrganization,context?.organizationRoles?.[org]]);if(signature===this.signature)return;this.clear();this.signature=signature;this.context=context;this.org=org;this.platform=context?.canCreateOrganization===true;this.admin=context?.organizationRoles?.[org]==='OrgAdmin';this.available=Boolean(context&&(org||this.platform));this.renderTabs();}
 confirmLeave(){return !this.busy&&(!this.dirty||window.confirm('Descartar los cambios no guardados del mantenedor?'));}
 renderTabs(){
  this.tabs.replaceChildren();this.hint.textContent=this.org?'Los activos y capacidades corresponden exclusivamente a la organización activa. Los catálogos de plataforma son compartidos.':'Administración de plataforma. Selecciona una organización para consultar su inventario.';
  if(this.org)for(const [key,label] of [['assets','Activos'],['capabilities','Capacidades de la organización']])this.tabs.append(this.tab(key,label));
  if(this.platform){for(const [key,label] of [['incident-categories','Categorías de incidentes'],['capabilities-catalog','Catálogo de capacidades'],['accounts','Estado de cuentas']])this.tabs.append(this.tab(key,label));this.tabs.append(button('Playbooks públicos',()=>this.openPublic()));}
  this.tabs.append(button('Organizaciones y miembros',()=>this.openOrganizations()));this.markTab();
 }
 tab(key,label){const tab=button(label,()=>{if(this.confirmLeave())void this.open(key);});tab.dataset.tab=key;return tab;}
 markTab(){for(const tab of this.tabs?.children??[])if(tab.dataset.tab&&tab.dataset.tab===this.kind)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');}
 editable(){return ['incident-categories','capabilities-catalog','accounts'].includes(this.kind)?this.platform:this.admin;}
 async open(kind,skip=0){
  if(this.busy)return;
  if(!Number.isSafeInteger(skip)||skip<0||skip>1000000)throw new Error('Página inválida.');
  if(this.kind!==kind)this.searchText='';
  const generation=++this.generation;this.kind=kind;this.skip=skip;this.rows=[];this.nextSkip=null;this.frozen=false;this.form.hidden=true;this.form.replaceChildren();this.dirty=false;this.editing=null;this.content.replaceChildren();this.commands.replaceChildren();this.markTab();
  if(kind==='accounts'){this.edit(null);return;}
  this.feedback.textContent='Consultando registros…';this.busy=true;this.changed();
  try{const path=maintenancePath(kind,this.org);const extra=this.platform&&kind.endsWith('catalog')||this.platform&&kind==='incident-categories'?'&includeInactive=true':'';const page=validateMaintenancePage(await this.api.request(path+'?skip='+skip+'&limit='+this.pageLimit+extra),kind,this.org,skip,this.pageLimit);if(generation!==this.generation)return;this.rows=page.items;this.nextSkip=page.nextSkip;this.feedback.textContent=tablePageSummary(skip,this.pageLimit,this.rows.length)+'. Búsqueda limitada a esta página.';this.renderRows();}
  catch(error){if(generation===this.generation){this.failure(error);this.commands.append(button('Reintentar listado',()=>void this.open(this.kind,this.skip)));}}finally{if(generation===this.generation){this.busy=false;this.changed();this.invitationPanel?.resume();}}
 }
 renderRows(){
  this.content.replaceChildren();this.commands.replaceChildren();
  if(this.editable()&&this.kind!=='capabilities')this.commands.append(button('Crear registro',()=>this.edit(null),'primary'));
  this.commands.append(button('Actualizar',()=>{if(this.confirmLeave())void this.open(this.kind,this.skip);}));
  const size=pageSizeControl('Registros por página de '+this.tabsLabel(),this.pageLimit,value=>{if(this.confirmLeave()){this.pageLimit=value;void this.open(this.kind);}else size.select.value=String(this.pageLimit);});this.commands.append(size.element);
  const previous=button('Página anterior',()=>{if(this.confirmLeave())void this.open(this.kind,this.skip-this.pageLimit);});previous.disabled=this.skip===0;
  const next=button('Página siguiente',()=>{if(this.confirmLeave())void this.open(this.kind,this.nextSkip);});next.disabled=this.nextSkip===null;this.commands.append(previous,next);
  const search=node('input');search.type='search';search.value=this.searchText;search.placeholder='Buscar por nombre en esta página';search.setAttribute('aria-label','Buscar registros');const label=node('label','Buscar registros');label.append(search);
  const table=node('table',undefined,'maintenance-table');const caption=node('caption','Registros de '+this.tabsLabel());table.append(caption);const head=node('tr');for(const text of ['Nombre','Estado','Detalles','Acciones']){const th=node('th',text);th.scope='col';head.append(th);}const thead=node('thead');thead.append(head);table.append(thead);const body=node('tbody');table.append(body);
  const matches=node('p');matches.setAttribute('role','status');
  const draw=()=>{
   body.replaceChildren();this.searchText=search.value;const term=search.value.trim().toLocaleLowerCase('es');
   const filtered=this.rows.filter(r=>r.name.toLocaleLowerCase('es').includes(term));
   for(const row of filtered){
    const tr=node('tr');tr.append(node('td',row.name));const status=node('td');
    const value=this.kind==='assets'?row.status:this.kind==='capabilities'?row.availability:row.isActive?'ACTIVE':'INACTIVE';
    status.append(badge(value,availability[value]??({Active:'Activo',Retired:'Retirado',ACTIVE:'Activo',INACTIVE:'Inactivo'})[value]??value));
    const detail=this.kind==='assets'?[assetKinds[row.kind],criticalities[row.criticality]].join(' · '):row.code;
    tr.append(status,node('td',detail));const action=node('td');
    if(this.editable())action.append(button('Editar '+row.name,()=>{if(this.confirmLeave())this.edit(row);}));else action.textContent='Solo lectura';
    tr.append(action);body.append(tr);
   }
   if(!filtered.length){const row=node('tr'),cell=node('td',term?'Sin coincidencias en esta página.':'No hay registros en esta página.');cell.colSpan=4;row.append(cell);body.append(row);}
   matches.textContent=term?`${filtered.length} coincidencias de ${this.rows.length} registros cargados. La búsqueda solo incluye esta página.`:'La búsqueda solo incluye esta página.';
  };
  search.addEventListener('input',draw);draw();
  const wrap=node('div',undefined,'table-scroll maintenance-table-wrap');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Tabla de '+this.tabsLabel());wrap.append(table);this.content.append(label,matches,wrap);
 }
 tabsLabel(){return ({assets:'activos',capabilities:'capacidades', 'incident-categories':'categorías','capabilities-catalog':'catálogo de capacidades'})[this.kind]??'cuentas';}
 field(name,label,value='',choices=null,required=true,max=200){const wrap=node('label',label);let input;if(choices){input=node('select');for(const [v,text] of Object.entries(choices)){const op=node('option',text);op.value=v;input.append(op);}}else{input=node(name==='description'||name==='notes'?'textarea':'input');input.maxLength=max;}input.name=name;input.id='maint-'+name;wrap.htmlFor=input.id;const labelText=node('span',label);wrap.textContent='';wrap.append(labelText);input.setAttribute('aria-label',label);input.required=required;input.value=value??'';wrap.append(input);this.form.append(wrap);return input;}
 edit(row){
  if(!this.editable())return;this.frozen=false;this.editing=row;this.form.replaceChildren();this.form.hidden=false;this.dirty=false;this.form.append(node('h2',row?'Editar '+row.name:'Nuevo registro · '+this.tabsLabel()));
  if(this.kind==='accounts'){
   this.form.append(node('p','Cambia el acceso global de una cuenta existente por su ID. No concede roles ni busca cuentas ajenas. Desactivar impide entrar en todas sus organizaciones.'));
   this.field('userId','ID de cuenta', '',null,true,36);this.field('isActive','Acceso a la aplicación','true',{true:'Activo',false:'Desactivado'});
  }else if(this.kind==='capabilities'){this.form.append(node('p',row.name));this.field('availability','Disponibilidad',row.availability,availability);this.field('notes','Notas',row.notes,null,false,2000);}
  else{
   if(this.kind!=='assets'&&!row)this.field('code','Código estable (mayúsculas y guiones bajos)','',null,true,60);
   this.field('name','Nombre',row?.name);
   if(this.kind==='assets'){this.field('kind','Tipo',row?.kind??'Other',assetKinds);this.field('criticality','Criticidad',row?.criticality??'Low',criticalities);if(row)this.field('status','Estado',row.status,{Active:'Activo',Retired:'Retirado'});}
   else{this.field('category','Grupo / categoría',row?.category,null,true,60);if(row)this.field('isActive','Disponibilidad',String(row.isActive),{true:'Activo',false:'Inactivo'});}
   this.field('description','Descripción',row?.description,null,false,2000);
  }
  const save=node('button','Guardar','primary');save.type='submit';this.form.append(save,button('Cancelar',()=>{if(this.confirmLeave()){this.form.hidden=true;this.dirty=false;}}));this.form.querySelector('input,select,textarea')?.focus();
 }
 async save(){
  if(this.busy||this.frozen||!this.editable()||!this.form.reportValidity())return;
  const f=Object.fromEntries(new FormData(this.form));const row=this.editing;let path,method,body;
  if(this.kind==='accounts'){if(!isUuid(f.userId)){this.feedback.textContent='Ingresa un ID de cuenta válido.';return;}if(!window.confirm('Confirmar el cambio de acceso global de esta cuenta?'))return;path='/api/users/'+f.userId+'/status';method='PATCH';body={isActive:f.isActive==='true'};}
  else{path=maintenancePath(this.kind,this.org);method=row?'PUT':'POST';body=this.kind==='capabilities'?{availability:f.availability,notes:f.notes||null,expectedRevision:row.revision}:this.kind==='assets'?{name:f.name.trim(),kind:f.kind,criticality:f.criticality,description:f.description||null,...(row?{status:f.status,expectedRevision:row.revision}:{})}:{name:f.name.trim(),category:f.category.trim(),description:f.description||null,...(row?{isActive:f.isActive==='true',expectedRevision:row.revision}:{code:f.code.trim()})};if(row)path+='/'+(row.id??row.capabilityId);}
  const generation=this.generation;this.busy=true;this.changed();for(const el of this.form.elements)el.disabled=true;this.feedback.textContent='Guardando…';
  try{const result=await this.api.jsonCommand(path,method,body,()=>generation===this.generation);if(generation!==this.generation)return;confirmMaintenanceReceipt(result,this.kind,body,row,this.org);this.dirty=false;this.form.hidden=true;this.busy=false;if(this.kind!=='accounts')await this.open(this.kind,this.skip);this.feedback.textContent='Cambios guardados y confirmados.';this.feedback.focus();}
  catch(error){if(generation===this.generation)this.failure(error);}
  finally{if(generation===this.generation){this.busy=false;for(const el of this.form.elements)el.disabled=false;const submit=this.form.querySelector('[type=submit]');if(submit)submit.disabled=this.frozen;this.changed();this.invitationPanel?.resume();}}
 }
 failure(error){this.frozen=error.status!==400;this.feedback.textContent=error.status===409?'El registro cambió o la operación está bloqueada por una regla de negocio. Actualiza y revisa antes de guardar; se conservan los campos.':error.status===403?'No tienes permiso para esta operación.':error.status===400?'Revisa los datos y el código del catálogo.':'No se pudo confirmar la operación. Actualiza antes de reenviarla.';if(error.status===401)this.expired();}
}

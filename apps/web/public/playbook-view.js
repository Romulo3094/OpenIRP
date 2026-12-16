import { controlDetail, controlText } from './playbook-controls.js';
import { PlaybookCatalog } from './playbooks.js';
import { isUuid } from './home.js';
export class PlaybookView {
  constructor(api,expired){
    this.api=api;this.capabilityNames=null;this.namesLoading=false;this.$=id=>document.getElementById(id);this.catalog=new PlaybookCatalog(api,s=>this.render(s),expired);
    this.$('playbook-source').addEventListener('change',()=>void this.catalog.list(0,this.$('playbook-source').value));
    this.$('playbook-refresh').addEventListener('click',()=>void this.catalog.list(this.catalog.state.skip));
    this.$('playbook-back').addEventListener('click',()=>void this.catalog.list(this.catalog.state.skip));
    this.$('playbook-prev').addEventListener('click',()=>void this.catalog.list(Math.max(0,this.catalog.state.skip-50)));
    this.$('playbook-next').addEventListener('click',()=>{if(this.catalog.state.nextSkip!==null)void this.catalog.list(this.catalog.state.nextSkip);});
  }
  /** Nombres de capacidades solo para mostrar; si la consulta falla se conservan los identificadores. */
  async loadCapabilityNames(){
    this.namesLoading=true;const names=new Map();let skip=0;
    try{for(let page=0;page<10&&skip!==null;page++){const r=await this.api.request(`/api/catalogs/capabilities?skip=${skip}&limit=100`);if(!Array.isArray(r?.items)||r.items.length>100||!r.items.every(i=>isUuid(i?.id)&&typeof i.name==='string'))throw new Error('Catálogo inválido.');for(const i of r.items)names.set(i.id.toLowerCase(),i.name);skip=r.nextSkip===skip+100?r.nextSkip:null;}
      this.capabilityNames=names;if(this.catalog.state.phase==='detail')this.render(this.catalog.state);}
    catch{this.capabilityNames=new Map();}finally{this.namesLoading=false;}
  }
  clear(){this.catalog.clear();}setOrganizations(o){this.catalog.setOrganizations(o);}setOrganization(o){this.catalog.setOrganization(o);}deactivate(){this.catalog.deactivate();}list(){return this.catalog.list(0);}
  render(s){
    const $=this.$,loading=s.phase.startsWith('loading'),ready=s.phase==='ready',detail=s.phase==='detail';
    if($('playbook-clone').parentElement!==$('playbook-published'))$('playbook-published').append($('playbook-clone'));
    $('playbook-workspace').setAttribute('aria-busy',String(loading));$('playbook-source').value=s.source;$('playbook-source').disabled=loading||!s.organization;
    $('playbook-refresh').disabled=loading||!s.organization;$('playbook-prev').disabled=!ready||s.skip===0;$('playbook-next').disabled=!ready||s.nextSkip===null;
    $('playbook-back').hidden=!(detail||s.phase==='error');$('playbook-detail').hidden=!detail;$('playbook-rows').replaceChildren();$('playbook-detail').replaceChildren();
    $('playbook-page').textContent=ready?`Página ${Math.floor(s.skip/50)+1} · ${s.items.length} registros en esta página`:'';
    $('playbook-status').textContent=!s.organization?'Selecciona una organización para consultar playbooks.':loading?'Consultando playbooks…':s.phase==='error'?[403,404].includes(s.errorStatus)?'El acceso o la publicación pueden haber cambiado. Actualiza la consulta.':'No pudimos completar la consulta. Pulsa Actualizar para reintentar.':ready&&!s.items.length?'No hay playbooks publicados en esta página.':detail?'Versión publicada consultada. Actualiza para comprobar cambios posteriores.':ready?'Consulta actualizada.':'';
    for(const p of s.items){const li=document.createElement('li'),b=document.createElement('button');li.className='pb-card';b.type='button';b.className='incident-link';b.textContent=p.title;b.disabled=!ready;b.addEventListener('click',()=>void this.catalog.open(p.id));const meta=document.createElement('p');meta.className='pb-card-meta';const scope=document.createElement('span');scope.className='pb-chip';scope.textContent=p.visibility==='PUBLIC'?'Público':'Organización activa';const id=document.createElement('span');id.className='pb-id';id.textContent='ID '+p.id;meta.append(scope,' ',id);li.append(b,meta);$('playbook-rows').append(li);}
    // En el detalle no se muestran los controles del listado, para no mezclar la paginación con la versión consultada.
    $('playbook-prev').parentElement.hidden=detail;$('playbook-page').hidden=detail;const filter=$('playbook-published').querySelector('.ux-filter');if(filter)filter.hidden=detail;
    $('playbook-clone').hidden=!detail;
    if(!detail)return;
    const d=s.detail,add=(tag,text,parent=$('playbook-detail'))=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
    const header=add('header','');header.className='pb-header';const titles=document.createElement('div');header.append(titles);add('h2',d.playbook.title,titles);
    const chips=document.createElement('p');chips.className='pb-chips';for(const text of [`Versión ${d.versionNumber}`,`Publicada ${new Date(d.publishedAt).toLocaleString('es-CL')}`,d.playbook.visibility==='PUBLIC'?'Público':'Organización activa']){const chip=document.createElement('span');chip.className='pb-chip';chip.textContent=text;chips.append(chip,' ');}titles.append(chips);
    header.append($('playbook-clone'));
    const ids=document.createElement('details');ids.className='pb-ids';const summary=document.createElement('summary');summary.textContent='Identificadores técnicos';ids.append(summary);add('p',`ID de versión: ${d.versionId} · Revisión del playbook: ${d.playbook.revision}`,ids);$('playbook-detail').append(ids);
    appendPlaybookContent($("playbook-detail"), d, {capabilityNames:this.capabilityNames});
    if(!this.capabilityNames&&!this.namesLoading&&d.requirements.length)void this.loadCapabilityNames();
  }
}


const flagText = {
  isRequired: ['Obligatorio', 'Opcional'],
  requiresApproval: ['Requiere aprobación', 'Sin aprobación requerida'],
  requiresEvidence: ['Requiere evidencia', 'Sin evidencia requerida']
};

/** Contenido de una versión: objetivo, instrucciones, pasos como línea de tiempo, dependencias y capacidades. */
export function appendPlaybookContent(container, item, { capabilityNames = null } = {}) {
  function add(tag, value, parent = container, className = '') {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }
  function section(title, className) {
    const box = add('section', '', container, 'pb-section ' + className);
    add('h3', title, box);
    return box;
  }
  const objective = section('Objetivo', 'pb-objective');
  add('p', item.objective, objective);
  const instructions = section('Instrucciones generales', 'pb-instructions');
  add('p', item.instructions, instructions, 'pb-prose');
  const ordered = [...item.steps].sort((a, b) => a.position - b.position);
  const stepsBox = section(`Pasos (${ordered.length})`, 'pb-steps-section');
  const steps = add('ol', '', stepsBox, 'pb-steps');
  for (const step of ordered) {
    const row = add('li', '', steps, 'pb-step');
    const marker = add('span', String(step.position), row, 'pb-step-marker');
    marker.setAttribute('aria-hidden', 'true');
    const body = add('div', '', row, 'pb-step-body');
    const title = add('h4', '', body, 'pb-step-title');
    const position = add('span', step.position + '. ', title, 'visually-hidden');
    add('span', step.code, title, 'pb-code');
    add('span', step.phase, title, 'pb-phase');
    add('p', step.instructions, body, 'pb-prose');
    const flags = add('ul', '', body, 'pb-flags');
    flags.setAttribute('aria-label', 'Condiciones del paso');
    for (const [key, [yes, no]] of Object.entries(flagText)) add('li', step[key] ? yes : no, flags, step[key] ? 'pb-flag pb-flag-on' : 'pb-flag');
    if (step.controls?.length) {
      const controls = add('div', '', body, 'pb-controls');
      add('h5', 'Controles obligatorios', controls);
      const list = add('ul', '', controls);
      for (const control of step.controls) {
        const entry = add('li', controlText(control), list);
        add('small', controlDetail(control), entry);
      }
    } else if (step.requiresApproval) add('p', 'Sin controles obligatorios declarados. La próxima versión deberá incluir al menos uno.', body, 'pb-controls-missing');
  }
  if (!ordered.length) add('p', 'Sin pasos.', stepsBox);
  const codes = new Map(item.steps.map(step => [step.id.toLowerCase(), step.code]));
  const positions = new Map(item.steps.map(step => [step.id.toLowerCase(), step.position]));
  const dependencies = section('Dependencias', 'pb-dependencies');
  const edges = add('ul', '', dependencies, 'pb-edges');
  for (const edge of [...item.dependencies].sort((a, b) => (positions.get(a.predecessorId.toLowerCase()) ?? 0) - (positions.get(b.predecessorId.toLowerCase()) ?? 0))) {
    const row = add('li', '', edges, 'pb-edge');
    add('span', codes.get(edge.predecessorId.toLowerCase()), row, 'pb-code');
    add('span', ' → ', row, 'pb-edge-arrow');
    add('span', codes.get(edge.successorId.toLowerCase()), row, 'pb-code');
  }
  if (!item.dependencies.length) add('p', 'Sin dependencias declaradas.', dependencies);
  const requirements = section('Capacidades requeridas', 'pb-requirements');
  const list = add('ul', '', requirements, 'pb-requirement-list');
  for (const requirement of item.requirements) {
    const level = requirement.level === 'Required' ? 'Obligatoria' : 'Recomendada';
    const scope = requirement.stepId ? 'Paso ' + codes.get(requirement.stepId.toLowerCase()) : 'Playbook completo';
    const name = capabilityNames?.get(requirement.capabilityId.toLowerCase());
    const row = add('li', '', list, 'pb-requirement');
    add('span', level, row, 'pb-level pb-level-' + requirement.level);
    add('span', name ? name : 'Capacidad ' + requirement.capabilityId, row, 'pb-requirement-name');
    add('span', scope, row, 'pb-requirement-scope');
  }
  if (!item.requirements.length) add('p', 'Sin capacidades declaradas.', requirements);
}

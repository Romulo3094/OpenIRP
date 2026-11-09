import { PlaybookCatalog } from './playbooks.js';
export class PlaybookView {
  constructor(api,expired){
    this.$=id=>document.getElementById(id);this.catalog=new PlaybookCatalog(api,s=>this.render(s),expired);
    this.$('playbook-source').addEventListener('change',()=>void this.catalog.list(0,this.$('playbook-source').value));
    this.$('playbook-refresh').addEventListener('click',()=>void this.catalog.list(this.catalog.state.skip));
    this.$('playbook-back').addEventListener('click',()=>void this.catalog.list(this.catalog.state.skip));
    this.$('playbook-prev').addEventListener('click',()=>void this.catalog.list(Math.max(0,this.catalog.state.skip-50)));
    this.$('playbook-next').addEventListener('click',()=>{if(this.catalog.state.nextSkip!==null)void this.catalog.list(this.catalog.state.nextSkip);});
  }
  clear(){this.catalog.clear();}setOrganizations(o){this.catalog.setOrganizations(o);}setOrganization(o){this.catalog.setOrganization(o);}deactivate(){this.catalog.deactivate();}list(){return this.catalog.list(0);}
  render(s){
    const $=this.$,loading=s.phase.startsWith('loading'),ready=s.phase==='ready',detail=s.phase==='detail';
    $('playbook-workspace').setAttribute('aria-busy',String(loading));$('playbook-source').value=s.source;$('playbook-source').disabled=loading||!s.organization;
    $('playbook-refresh').disabled=loading||!s.organization;$('playbook-prev').disabled=!ready||s.skip===0;$('playbook-next').disabled=!ready||s.nextSkip===null;
    $('playbook-back').hidden=!(detail||s.phase==='error');$('playbook-detail').hidden=!detail;$('playbook-rows').replaceChildren();$('playbook-detail').replaceChildren();
    $('playbook-page').textContent=ready?`Página ${Math.floor(s.skip/50)+1} · ${s.items.length} registros en esta página`:'';
    $('playbook-status').textContent=!s.organization?'Selecciona una organización para consultar playbooks.':loading?'Consultando playbooks…':s.phase==='error'?[403,404].includes(s.errorStatus)?'El acceso o la publicación pueden haber cambiado. Actualiza la consulta.':'No pudimos completar la consulta. Pulsa Actualizar para reintentar.':ready&&!s.items.length?'No hay playbooks publicados en esta página.':detail?'Versión publicada consultada. Actualiza para comprobar cambios posteriores.':ready?'Consulta actualizada.':'';
    for(const p of s.items){const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.className='incident-link';b.textContent=p.title;b.disabled=!ready;b.addEventListener('click',()=>void this.catalog.open(p.id));const meta=document.createElement('p');meta.textContent=`${p.visibility==='PUBLIC'?'Público':'Organización activa'} · ID ${p.id}`;li.append(b,meta);$('playbook-rows').append(li);}
    $('playbook-clone').hidden=!detail;
    if(!detail)return;
    const d=s.detail,add=(tag,text,parent=$('playbook-detail'))=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
    add('h2',d.playbook.title);add('p',`Versión ${d.versionNumber} · Publicada ${new Date(d.publishedAt).toLocaleString('es-CL')}`);add('p',`ID de versión: ${d.versionId} · Revisión del playbook: ${d.playbook.revision}`);
    appendPlaybookContent($("playbook-detail"), d);
  }
}


export function appendPlaybookContent(container, item) {
  function add(tag, value, parent = container) {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  }
  add('h3', 'Objetivo');
  add('p', item.objective);
  add('h3', 'Instrucciones generales');
  add('p', item.instructions);
  add('h3', 'Pasos');
  const steps = add('ol', '');
  for (const step of [...item.steps].sort((a, b) => a.position - b.position)) {
    const row = add('li', '', steps);
    add('h4', step.position + '. ' + step.code + ' · ' + step.phase, row);
    add('p', step.instructions, row);
    const flags = [
      step.isRequired ? 'Obligatorio' : 'Opcional',
      step.requiresApproval ? 'Requiere aprobación' : 'Sin aprobación requerida',
      step.requiresEvidence ? 'Requiere evidencia' : 'Sin evidencia requerida'
    ];
    add('p', flags.join(' · '), row);
  }
  if (!item.steps.length) add('p', 'Sin pasos.');
  const codes = new Map(item.steps.map(step => [step.id.toLowerCase(), step.code]));
  add('h3', 'Dependencias');
  for (const edge of item.dependencies) {
    add('p', codes.get(edge.predecessorId.toLowerCase()) + ' → ' + codes.get(edge.successorId.toLowerCase()));
  }
  if (!item.dependencies.length) add('p', 'Sin dependencias declaradas.');
  add('h3', 'Capacidades requeridas');
  for (const requirement of item.requirements) {
    const level = requirement.level === 'Required' ? 'Obligatoria' : 'Recomendada';
    const scope = requirement.stepId ? 'Paso ' + codes.get(requirement.stepId.toLowerCase()) : 'Playbook completo';
    add('p', level + ' · Capacidad ' + requirement.capabilityId + ' · ' + scope);
  }
  if (!item.requirements.length) add('p', 'Sin capacidades declaradas.');
}

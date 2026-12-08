import { mountWorkbench, syncWorkbench } from './workbench.js';
import { isUuid, statusLabels } from './home.js';

export function parseIncidentLink(hash) {
  const parts = hash.split('/');
  return parts.length === 3 && parts[0] === '#incident' && isUuid(parts[1]) && isUuid(parts[2])
    ? { organization: parts[1], incident: parts[2] } : null;
}
// Keep exactly one selected subsection, including its loading/saving phases.
function phaseSection(phase) {
  const section = phase.replace(/^(loading|saving)-/, '').split('-')[0];
  return section === 'capability' ? 'capabilities' : section;
}
export function markCurrentSection(items, phase) {
  const section = phaseSection(phase);
  for (const item of items) {
    if (item.dataset.section === section) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
}
export const memberRoleLabels = { OrgAdmin: 'Administrador de organización', Analyst: 'Analista', Viewer: 'Lector' };
export function nextIncidentAction(item) {
  if (!item) return null;
  if (item.status === 'REGISTERED') return { label: 'Comenzar recorrido: activos', target: 'detail-assets' };
  if (item.status === 'RESOLVED') return { label: 'Preparar cierre', target: 'detail-workflow' };
  if (['CLOSED', 'DISCARDED'].includes(item.status)) return { label: 'Consultar cierre e historial', target: 'detail-closure' };
  if (!item.isImpactAssessmentComplete) return { label: 'Completar impacto CIA', target: 'detail-impact' };
  if (!item.isContextAssessmentComplete) return { label: 'Completar contexto operativo', target: 'detail-context' };
  if (!item.isCriticalityAssessmentComplete) return { label: 'Revisar criticidad', target: 'detail-criticality' };
  return item.status === 'IN_RESPONSE' ? { label: 'Continuar respuesta', target: 'detail-executions' }
    : { label: 'Revisar estado y siguiente etapa', target: 'detail-workflow' };
}
export function filterVisiblePage(rows, query = '', status = '') {
  const term = query.trim().toLocaleLowerCase('es');
  return rows.filter(row => (!status || row.status === status) &&
    (!term || row.title.toLocaleLowerCase('es').includes(term)));
}
export const countLabel = status => ({ACTIVE:'Activas',WITHDRAWN:'Retiradas',PENDING:'Pendientes',IN_PROGRESS:'En curso',BLOCKED:'Bloqueadas',COMPLETED:'Completadas',CANCELLED:'Canceladas',SKIPPED:'Omitidas',APPROVED:'Aprobadas',REJECTED:'Rechazadas'})[status] ?? 'Otros registros';
const $ = id => document.getElementById(id);
let view;
let journey;
let account;
let accountUserId;
let nextButton;
let lastOrganization;
const buttons = new Map();
function button(label, action, css = 'secondary') {
  const item = document.createElement('button'); item.type = 'button'; item.className = css; item.textContent = label;
  item.addEventListener('click', action); return item;
}
function detailsAround(nodes, title, parent) {
  const details = document.createElement('details'); details.className = 'ux-technical';
  const summary = document.createElement('summary'); summary.textContent = title; details.append(summary);
  for (const node of nodes) if (node) details.append(node);
  parent.append(details); return details;
}
function activate(id) {
  if (!view.state.item || !view.leaveConfirmed()) return;
  const source = $(id);
  // Existing listeners own generation checks and API authorization. No synthetic writes.
  if (source && !source.disabled) source.click();
}
export function mountUx(incidentView) {
  view = incidentView;
  const skip = document.createElement('a'); skip.href = '#home-view'; skip.id = 'ux-skip'; skip.className = 'skip-link'; skip.textContent = 'Saltar al contenido';
  document.body.prepend(skip); $('home-view').tabIndex = -1;
  account = document.createElement('p'); account.id = 'ux-account'; account.className = 'ux-account';
  $('organization-select').parentElement.append(account);
  const copyId=button('Copiar mi ID de cuenta',async()=>{if(!isUuid(accountUserId))return;try{await navigator.clipboard.writeText(accountUserId);copyId.textContent='ID de cuenta copiado';}catch{copyId.textContent='No se pudo copiar el ID de cuenta';}});copyId.id='ux-copy-account';account.after(copyId);
  journey = document.createElement('div'); journey.id = 'ux-journey'; journey.className = 'ux-journey'; journey.hidden = true;
  const crumb = button('Volver al incidente', () => { if (view.state.item && view.leaveConfirmed()) void view.open(view.state.item.id); });
  crumb.id = 'ux-incident-back';
  const stage = document.createElement('p'); stage.id = 'ux-stage'; stage.className = 'ux-stage';
  const nav = document.createElement('nav'); nav.setAttribute('aria-label', 'Secciones del incidente');
  for (const [label, target] of [['Resumen','summary'],['Evaluación','detail-assets'],['Respuesta','detail-executions'],['Evidencias','detail-evidence'],['IA','detail-ai-summary'],['Cierre','detail-workflow']]) {
    const item = button(label, () => target === 'summary' ? crumb.click() : activate(target));
    nav.append(item); buttons.set(label, item);
  }
  const subnav = document.createElement('nav'); subnav.className = 'ux-subnav'; subnav.id = 'ux-evaluation-nav'; subnav.setAttribute('aria-label', 'Evaluación del incidente');
  for (const [label, target, section] of [['Activos','detail-assets','assets'],['Capacidades','detail-capabilities','capabilities'],['Impacto CIA','detail-impact','impact'],['Contexto','detail-context','context'],['Criticidad','detail-criticality','criticality'],['Severidad','detail-severity-open','severity']]) {
    const item = button(label,()=>activate(target)); item.dataset.section = section; subnav.append(item);
  }
  const closureNav = document.createElement('nav'); closureNav.id = 'ux-closure-nav'; closureNav.setAttribute('aria-label','Etapas de cierre');
  for (const [label,target,section] of [['1. Resolución y requisitos','detail-workflow','workflow'],['2. Riesgo residual','detail-risk','risk'],['3. Decisión de cierre','detail-closure','closure']]) {
    const item = button(label,()=>activate(target)); item.dataset.section = section; closureNav.append(item);
  }
  const permalink=button('Copiar enlace al incidente',async()=>{
    const item=view.state.item;if(!item)return;
    try {await navigator.clipboard.writeText(location.origin+location.pathname+'#incident/'+item.organizationId+'/'+item.id);permalink.textContent='Enlace copiado';}
    catch {permalink.textContent='No se pudo copiar. Copia la dirección de esta página.';}
  });permalink.id='ux-permalink';
  journey.append(crumb,stage,nav,subnav,closureNav,permalink);
  $('incident-workspace').querySelector('.home-heading').after(journey);
  const heading = $('detail-title').parentElement;
  const actions = heading.querySelector('.incident-actions');
  const more = document.createElement('details'); more.className = 'ux-actions';
  const summary = document.createElement('summary'); summary.textContent = 'Todas las acciones del incidente'; more.append(summary,actions);
  heading.after(more);
  const facts = $('detail-status').closest('dl'); heading.after(facts);
  const technical = document.createElement('dl');
  for (const id of ['detail-id','detail-revision']) technical.append($(id).parentElement);
  detailsAround([technical], 'Identificadores y revisión técnica', facts.parentElement);
  const responsibleLabel = $('detail-assigned').parentElement.querySelector('dt'); responsibleLabel.textContent = 'Responsable';
  nextButton = button('Continuar',()=>activate(nextButton.dataset.target),'primary'); nextButton.id = 'ux-next-action';
  facts.after(nextButton);
  const history = $('incident-history').parentElement;
  detailsAround([$('history-status'),$('incident-history'),$('history-more')], 'Consultar historial de cambios', history);
  history.querySelector('h3').hidden = true;
  // Keep full readiness data available without placing every diagnostic before the action.
  detailsAround([$('workflow-facts'),$('workflow-counts')], 'Ver diagnóstico y conteos completos', $('workflow-facts').parentElement);
  $('execution-archived').classList.add('ux-warning');
  $('execution-control-panel').classList.add('ux-control-panel');
  $('admin-create').querySelectorAll('input').forEach(input=>{
    if (input.name === 'password') {
      const hint=document.createElement('p');hint.className='ux-help';hint.id='ux-password-help';hint.textContent='De 12 a 128 caracteres. Incluye mayúsculas, minúsculas, números y símbolos. Entrega la contraseña inicial por un canal seguro.';
      input.setAttribute('aria-describedby',hint.id);input.closest('label').after(hint);
      const toggle=button('Mostrar contraseña inicial',()=>{const hidden=input.type==='password';input.type=hidden?'text':'password';toggle.textContent=hidden?'Ocultar contraseña inicial':'Mostrar contraseña inicial';toggle.setAttribute('aria-pressed',String(hidden));});
      toggle.setAttribute('aria-pressed','false');hint.after(toggle);
    }
    if(input.name === 'country') {const hint=document.createElement('p');hint.id='ux-country-help';hint.className='ux-help';hint.textContent='Código de dos letras, por ejemplo CL para Chile. El ejemplo no es un valor ingresado.';input.setAttribute('aria-describedby',hint.id);input.closest('label').after(hint);}
  });
  for(const [id,title] of [['incident-list-rows','incidentes'],['draft-rows','playbooks privados'],['playbook-rows','playbooks publicados']]){
    const list=$(id);const box=document.createElement('div');box.className='ux-filter';
    const label=document.createElement('label');label.textContent='Buscar '+title+' en esta página';
    const input=document.createElement('input');input.type='search';input.maxLength=200;input.placeholder='Escribe parte del título';label.append(input);
    const note=document.createElement('p');note.className='ux-filter-note';note.setAttribute('role','status');
    const status=document.createElement('select');status.setAttribute('aria-label','Estado en esta página');status.add(new Option('Todos los estados',''));for(const [value,label] of Object.entries(statusLabels))status.add(new Option(label,value));
    const filter=()=>{const rows=[...list.children].map(node=>({node,title:node.querySelector('button')?.textContent??node.textContent,status:Object.keys(statusLabels).find(key=>statusLabels[key]===node.children[1]?.textContent)??''}));const matches=new Set(filterVisiblePage(rows,input.value,id==='incident-list-rows'?status.value:'').map(row=>row.node));for(const row of rows)row.node.hidden=!matches.has(row.node);note.textContent=input.value.trim()||status.value?`${matches.size} coincidencias en la página cargada. La búsqueda no incluye otras páginas.`:'Solo filtra los registros de la página cargada.';};
    if(id==='incident-list-rows'){const statusLabel=document.createElement('label');statusLabel.textContent='Estado en esta página';statusLabel.append(status);box.append(statusLabel);status.addEventListener('change',filter);}
    input.addEventListener('input',filter);new MutationObserver(filter).observe(list,{childList:true});
    box.append(label,note);(list.closest('table') ?? list).before(box);list.addEventListener('ux-clear-filter',()=>{input.value='';status.value='';filter();});
  }
  const addHelp=document.createElement('p');addHelp.className='ux-help';addHelp.textContent='Para incorporar una cuenta existente, pide a esa persona que use «Copiar mi ID de cuenta» y te entregue el valor por un canal autorizado. No se buscan ni se enumeran cuentas de otras organizaciones. El ID no es una dirección de correo.';
  $('admin-add-fields').querySelector('legend').after(addHelp);
  mountWorkbench(incidentView);
}
export function syncUx({state, activePanel, context, organization, authenticated, saving}) {
  if (!journey) return;
  if(organization!==lastOrganization){for(const id of ['incident-list-rows','draft-rows','playbook-rows'])$(id).dispatchEvent(new Event('ux-clear-filter'));lastOrganization=organization;}
  $('ux-skip').href = authenticated ? '#home-view' : '#login-title';
  accountUserId=context?.userId;
  $('ux-copy-account').hidden=!authenticated||!isUuid(accountUserId);
  const role = context?.organizationRoles?.[organization];
  syncWorkbench({state,saving,role});
  if(role==='Viewer')for(const id of ['incident-new','detail-edit','detail-assign','workflow-edit','impact-edit','context-edit','criticality-edit','severity-edit','evidence-new','execution-choose']){const action=$(id);if(action)action.hidden=true;}

  account.textContent = authenticated ? [context?.email, memberRoleLabels[role] ?? (context?.canCreateOrganization && !organization ? 'Administrador de plataforma' : organization ? 'Acceso a la organización seleccionada' : 'Selecciona una organización')].filter(Boolean).join(' · ') : '';
  const visible=activePanel==='incidents'&&Boolean(state.item)&&!['form','list','idle'].includes(state.phase);
  journey.hidden=!visible;
  if(authenticated&&!visible&&(activePanel!=='incidents'||['list','idle'].includes(state.phase))&&location.hash.startsWith('#incident/'))history.replaceState(null,'',location.pathname);
  if(visible){
    const link='#incident/'+state.item.organizationId+'/'+state.item.id;
    if(location.hash!==link)history.replaceState(null,'',link);
    $('ux-stage').textContent=state.item.title+' · '+(statusLabels[state.item.status]??'Estado por consultar');
    $('ux-incident-back').hidden=state.phase==='detail';
    const evaluation=['assets','capabilities','impact','context','criticality','severity'].includes(phaseSection(state.phase));
    const closing=['workflow','risk','closure'].some(p=>state.phase.includes(p));
    $('ux-evaluation-nav').hidden=!evaluation;$('ux-closure-nav').hidden=!closing;
    markCurrentSection($('ux-evaluation-nav').querySelectorAll('button'), state.phase);
    markCurrentSection($('ux-closure-nav').querySelectorAll('button'), state.phase);
    const current=state.phase==='detail'?'Resumen':evaluation?'Evaluación':closing?'Cierre':state.phase.includes('evidence')?'Evidencias':state.phase.includes('ai')?'IA':'Respuesta';
    for(const [label,item] of buttons) {if(label===current)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');}
    for(const b of journey.querySelectorAll('button')) b.disabled=saving;
    const next=nextIncidentAction(state.item);nextButton.textContent=next.label;nextButton.dataset.target=next.target;nextButton.disabled=saving;
    $('incident-back').textContent=state.phase==='detail'?'Volver al listado':'Volver al incidente';
  }
  for(const id of ['ai-source','ai','evidence']) {
    const prev=$(id==='ai-source'?'ai-source-prev':id==='ai'?'ai-prev':'evidence-prev');
    const next=$(id==='ai-source'?'ai-source-next':id==='ai'?'ai-next':'evidence-next');
    if(prev&&next) {const single=prev.disabled&&next.disabled&&!saving;prev.hidden=single;next.hidden=single;}
  }
}

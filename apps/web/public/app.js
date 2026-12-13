import { mountJourneyHistory,stageTargets } from './incident-navigation.js';
import { mountAccountAccess,InvitationPanel } from './account-access.js';
import { MaintenanceView } from './maintenance.js';
import { SessionActivity } from './session-activity.js';
import { mountUx, syncUx, parseIncidentLink } from './ux.js';
import { mountIncidentSearch } from './incident-search.js';
import { AdministrationView } from './administration-view.js';
import { administrationContext } from './administration-api.js';
import { PlaybookDraftView } from './playbook-draft-view.js';
import { PlaybookView } from './playbook-view.js';
import { AccessApi, ApiError } from './api.js';
import { IncidentView } from './incident-view.js';
import { HomeController, summarize, statusLabels, severityLabels } from './home.js';
import { icon } from './workbench.js';

const api = new AccessApi();
const sessionActivity = new SessionActivity(api);
const initialIncidentLink = parseIncidentLink(location.hash);
let restoredIncidentLink = false;
let incidentNavigation;
const $ = id => document.getElementById(id);
const form = $('login-form');
let busy = false;
let authenticated = false;
let organizations = [];
let adminContext = null;
const home = new HomeController(api, renderHome, () => showLogin('Tu sesión finalizó. Inicia sesión nuevamente.'));
let activePanel='home';
// The view emits its initial state during construction; defer the control synchronization.
const incidents = new IncidentView(api,{expired:()=>showLogin('Tu sesión finalizó. Inicia sesión nuevamente.'),saved:()=>{sessionActivity.drafts.clear();void home.page(0);},busyChanged:()=>queueMicrotask(syncWorkControls),openDraft:id=>openAiDraft(id)});
const playbooks=new PlaybookView(api,()=>showLogin('Tu sesión finalizó. Inicia sesión nuevamente.'));
const drafts = new PlaybookDraftView(api, {
  expired: () => showLogin('Tu sesión finalizó. Inicia sesión nuevamente.'),
  changed: () => queueMicrotask(syncWorkControls),
  canSave: () => !busy
});

const admin = new AdministrationView(api, {
  expired: () => showLogin('Tu sesión finalizó. Inicia sesión nuevamente.'),
  changed: () => queueMicrotask(syncWorkControls),
  sessionChanged: () => queueMicrotask(() => void checkSession()),
  canSave: () => !busy
});
const maintenance = new MaintenanceView(api, {
 changed:()=>queueMicrotask(syncWorkControls), expired:()=>showLogin('Tu sesión finalizó. Inicia sesión nuevamente.'),
 openPublic:()=>{ if(!adminContext?.canCreateOrganization||!leaveWork())return;panel('playbooks');playbooks.deactivate();drafts.organization='platform';$('draft-refresh').textContent='Actualizar playbooks públicos';$('draft-workspace').querySelector(':scope > p').textContent='Catálogo público de plataforma. Las publicaciones serán compartidas con usuarios autenticados; requieren revisión y decisión explícitas. Guardar solo crea un borrador.';const searchLabel=$('draft-list').querySelector('.ux-filter label');if(searchLabel?.firstChild)searchLabel.firstChild.textContent='Buscar playbooks públicos en esta página';$('draft-title').textContent='Administración de playbooks públicos';$('playbook-published').hidden=true;$('playbook-author').hidden=true;$('draft-workspace').hidden=false;void drafts.list(); },
 openOrganizations:()=>{if(leaveWork())panel('admin');}
});
const maintenanceButton=document.createElement('button');maintenanceButton.id='nav-maintenance';maintenanceButton.type='button';maintenanceButton.className='nav-item';const maintenanceIcon=document.createElement('span');maintenanceIcon.setAttribute('aria-hidden','true');maintenanceIcon.append(icon('database'));maintenanceButton.append(maintenanceIcon,' Mantenedores');$('nav-admin').after(maintenanceButton);
maintenanceButton.addEventListener('click',()=>{if(leaveWork()){panel('maintenance');if(!maintenance.kind)void maintenance.open(maintenance.org?'assets':'incident-categories');$('maintenance-title').focus();}});
const panels = { home: 'Inicio', incidents: 'Incidentes', playbooks: 'Playbooks', admin: 'Administración', maintenance:'Mantenedores' };
mountUx(incidents);
function openAiDraft(id) {
  if (!id || !leaveWork()) return;
  panel('playbooks');
  if (enterDraftWorkspace()) void drafts.open(id);
}
function updateAdminAccess() {
  const current = organizations.find(org => org.id === home.state.organization);
  maintenance.setContext(adminContext, home.state.organization);
  $('nav-maintenance').hidden = !maintenance.available;
  admin.setAccess(adminContext, current, activePanel === 'admin');
  $('nav-admin').hidden = !admin.available;
  if (activePanel === 'admin' && !admin.available) panel('home');
}

function closeDrafts() {
  drafts.clear();
  $('draft-workspace').hidden = true;
  $('playbook-published').hidden = false;
  $('playbook-author').hidden = false;
}

function leaveWork() {
  return !busy && incidents.leaveConfirmed() && drafts.leaveConfirmed() && admin.confirmLeave() && maintenance.confirmLeave();
}

function syncWorkControls(){
  sessionActivity.setIdentity(authenticated ? adminContext?.userId : null, home.state.organization);
  const saving = incidents.saving || drafts.saving || admin.saving || maintenance.busy;
  const locked = busy || saving;
  $('organization-select').disabled=locked||!organizations.length;
  $('home-logout').disabled=locked;
  for (const name of Object.keys(panels)) $('nav-' + name).disabled = locked;
  $('playbook-author').disabled = locked || !playbooks.catalog.state.organization;
  $('draft-exit').disabled = locked;
  $('playbook-clone').disabled = locked;
  admin.syncControls();
  syncUx({state:incidents.state,activePanel,context:adminContext,organization:home.state.organization,authenticated,saving:locked});
}
function panel(name){
  if (activePanel === 'playbooks' && name !== 'playbooks') {
    playbooks.deactivate();
    closeDrafts();
  }
  activePanel=name;$('home-view').setAttribute('aria-labelledby',name === 'maintenance' ? 'maintenance-title' : name === 'admin' ? 'admin-title' : name === 'playbooks' ? 'playbook-title' : name === 'incidents' ? 'incident-title' : 'home-title');$('playbook-workspace').hidden=name!=='playbooks';$('home-overview').hidden=name!=='home';$('incident-workspace').hidden=name!=='incidents';
  $('admin-workspace').hidden = name !== 'admin';
  maintenance.root.hidden = name !== 'maintenance';
  for (const value of Object.keys(panels)) {
    const button = $('nav-' + value);
    button.classList.toggle('nav-current', name === value);
    if (name === value) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  updateAdminAccess();
  document.title = panels[activePanel] + ' · OpenIRP';
}
$('nav-admin').addEventListener('click', () => {
  if (activePanel !== 'admin' && admin.available && leaveWork()) {
    panel('admin');
    void incidents.list();
    $('admin-title').focus();
  }
});
$('nav-home').addEventListener('click',()=>{if(leaveWork()){panel('home');void incidents.list();$('home-title').focus();}});
$('nav-incidents').addEventListener('click',()=>{if(leaveWork()){panel('incidents');void incidents.list();}});


$('nav-playbooks').addEventListener('click',()=>{if(activePanel!=='playbooks'&&leaveWork()){panel('playbooks');void incidents.list();void playbooks.list();$('playbook-title').focus();}});
function enterDraftWorkspace() {
  const organization = playbooks.catalog.state.organization;
  if (!organization || !leaveWork()) return false;
  playbooks.deactivate();
  drafts.organization = organization;
  $('draft-refresh').textContent='Actualizar playbooks privados';
  $('draft-workspace').querySelector(':scope > p').textContent='Catálogo privado de la organización activa. Guardar conserva el playbook como borrador.';
  const searchLabel=$('draft-list').querySelector('.ux-filter label');if(searchLabel?.firstChild)searchLabel.firstChild.textContent='Buscar playbooks privados en esta página';
  $('draft-title').textContent='Autoría de playbooks de la organización';
  $('playbook-published').hidden = true;
  $('playbook-author').hidden = true;
  $('draft-workspace').hidden = false;
  $('draft-title').focus();
  return true;
}
$('playbook-author').addEventListener('click', () => {
  if (enterDraftWorkspace()) void drafts.list();
});
$('playbook-clone').addEventListener('click', () => {
  const { detail, source, organization } = playbooks.catalog.state;
  if (!detail || !enterDraftWorkspace()) return;
  const destination = organizations.find(item => item.id === organization);
  $('draft-clone-destination').textContent = 'Se creará un borrador privado en ' + (destination?.name ?? 'la organización activa') + '.';
  void drafts.openCloneSource(detail.playbook.id, source);
});
$('draft-exit').addEventListener('click', () => {
  if (!leaveWork()) return;
  closeDrafts();
  void playbooks.list();
  $('playbook-author').focus();
});
window.addEventListener('beforeunload', event => {
  if (!drafts.dirty && !drafts.saving && !admin.saving) return;
  event.preventDefault();
  event.returnValue = '';
});

function renderHome(state) {
  const ready = state.phase === 'ready';
  const summary = ready ? (state.totals??summarize(state.items)) : null;
  for (const key of ['count', 'open', 'urgent', 'pending']) $('metric-' + key).textContent = summary ? String(summary[key]) : '—';
  $('home-data').setAttribute('aria-busy', String(state.phase === 'loading'));
  $('incident-rows').replaceChildren();
  $('incident-table-wrap').hidden = !ready || !state.items.length;
  $('home-empty').hidden = ready && state.items.length > 0;
  $('home-refresh').disabled = !state.organization || state.phase === 'loading';
  $('previous-page').disabled = !ready || state.skip === 0;
  $('next-page').disabled = !ready || state.nextSkip === null;
  $('incident-page-size').value = String(state.limit);
  $('incident-page-size').disabled = !state.organization || state.phase === 'loading';
  const pageNumber = Math.floor(state.skip / state.limit) + 1;
  const pageCount = ready && state.totals ? Math.max(1, Math.ceil(state.totals.count / state.limit)) : null;
  $('page-label').textContent = state.organization ? `Página ${pageNumber}${pageCount === null ? '' : ` de ${pageCount}`}` : 'Sin selección';
  const total = ready && state.totals ? ` de ${state.totals.count}` : '';
  $('page-range').textContent = ready ? state.items.length ? `Registros ${state.skip + 1}–${state.skip + state.items.length}${total}` : `No hay registros en esta página${total}` : 'Sin datos consultados';
  $('incident-table-wrap').scrollTop = 0;
  notice('home-notice');
  if (state.phase === 'loading') {
    $('empty-title').textContent = 'Cargando incidentes…'; $('empty-description').textContent = 'Estamos consultando la organización seleccionada.';
    $('home-status').textContent = 'Consultando incidentes…';
  } else if (state.phase === 'error') {
    $('empty-title').textContent = 'No pudimos cargar los incidentes';
    const denied = [403, 404].includes(state.errorStatus);
    $('empty-description').textContent = denied ? 'El acceso puede haber cambiado. Actualiza tu sesión o selecciona otra organización.' : 'Comprueba tu conexión y pulsa Actualizar para volver a intentarlo.';
    notice('home-notice', denied ? 'No tienes acceso a los incidentes de esta organización.' : 'No se pudo completar la consulta. Los indicadores no están disponibles.');
    $('home-status').textContent = 'Consulta no completada.';
  } else if (!state.organization) {
    $('empty-title').textContent = organizations.length ? 'Elige tu organización' : 'Sin organizaciones disponibles';
    $('empty-description').textContent = organizations.length ? 'Verás aquí los incidentes a los que tienes acceso.' : 'Tu cuenta está activa, pero no tiene organizaciones disponibles. Contacta al administrador si necesitas acceso.';
    $('home-status').textContent = '';
  } else {
    $('empty-title').textContent = 'Sin incidentes en esta página'; $('empty-description').textContent = 'No se encontraron registros. Puedes actualizar la consulta o volver a la página anterior.';
    $('home-status').textContent = `Consulta actualizada a las ${state.checkedAt.toLocaleTimeString('es-CL', {hour:'2-digit', minute:'2-digit'})}. Indicadores de todos los resultados de la consulta en la organización.`;
  }
  if (!ready) return;
  for (const item of state.items) {
    const row = document.createElement('tr');
    const title = document.createElement('td'); const link=document.createElement('button');link.className='incident-link';link.textContent=item.title;link.addEventListener('click',()=>{panel('incidents');void incidents.open(item.id);});title.append(link);
    const id = document.createElement('small'); id.textContent = `ID ${item.id.slice(0, 8)}`; title.append(id);
    const status = document.createElement('td'); const badge = document.createElement('span');
    badge.className = 'status-badge' + (Object.hasOwn(statusLabels, item.status) ? ' status-' + item.status : '');
    badge.textContent = Object.hasOwn(statusLabels, item.status) ? statusLabels[item.status] : 'Estado no reconocido'; status.append(badge);
    const severity = document.createElement('td'); const level = document.createElement('span');
    level.className = 'severity-badge severity-' + (item.severity ?? 'none');
    level.textContent = item.severity ? severityLabels[item.severity] : item.classificationStatus === 'Pending' ? 'Pendiente de completar' : 'Sin evaluar'; severity.append(level);
    const date = document.createElement('td'); const time = document.createElement('time'); time.dateTime = item.createdAt;
    time.textContent = new Date(item.createdAt).toLocaleDateString('es-CL', { day:'2-digit', month:'short', year:'numeric' }); date.append(time);
    row.append(title, status, severity, date); $('incident-rows').append(row);
  }
}

function notice(id, message = '') { $(id).textContent = message; $(id).hidden = !message; }
function passwordHidden() {
  $('password').type = 'password';
  $('toggle-password').textContent = 'Mostrar';
  $('toggle-password').setAttribute('aria-pressed', 'false');
}
function showLogin(message = '', focus = true) {
  if(authenticated)sessionActivity.prepareRecovery();
  const entering = $('access-shell').hidden;
  authenticated = false;
  organizations = [];
  adminContext = null;
  admin.clear();
  maintenance.clear();
  home.clear();
  incidents.clear();playbooks.clear();panel('home');
  $('organization-select').replaceChildren();
  $('home-view').hidden = true;
  $('access-shell').hidden = false;
  $('checking').hidden = true;
  $('session-view').hidden = true;
  $('login-view').hidden = false;
  $('organization-list').replaceChildren();
  $('organization-summary').textContent = '';
  $('password').value = '';
  passwordHidden();
  notice('login-notice', message);
  document.title = 'Iniciar sesión · OpenIRP';
  if (entering) window.scrollTo(0, 0);
  if (focus) $('login-title').focus({preventScroll:true});
}
function showSession(available, context, focus = true) {
  const entering = $('home-view').hidden;
  authenticated = true;
  organizations = available;
  adminContext = context;
  home.setOrganizations(available);
  incidents.setOrganizations(available);
  playbooks.setOrganizations(available);
  if (drafts.organization && drafts.organization !== 'platform' && !available.some(org => org.id === drafts.organization)) closeDrafts();
  incidents.setOrganization(home.state.organization);
  playbooks.setOrganization(home.state.organization);
  const selected = home.state.organization;
  const placeholder = new Option(available.length ? 'Selecciona una organización' : 'Sin organizaciones disponibles', '');
  $('organization-select').replaceChildren(placeholder, ...available.map(org => new Option(org.name, org.id)));
  $('organization-select').value = selected;
  $('organization-select').disabled = !available.length;
  $('organization-hint').textContent = selected ? `Resumen de ${available.find(o => o.id === selected).name}.` : 'Selecciona una organización para consultar sus incidentes.';
  $('home-view').hidden = false;
  $('access-shell').hidden = true;
  $('checking').hidden = true;
  $('login-view').hidden = true;
  $('session-view').hidden = true;
  $('password').value = '';
  passwordHidden();
  notice('session-notice');
  $('organization-summary').textContent = organizations.length ? 'Estas organizaciones están disponibles para tu cuenta:' : 'Tu cuenta no tiene organizaciones disponibles. Contacta al administrador si necesitas acceso.';
  $('organization-list').replaceChildren(...organizations.map(org => {
    const li = document.createElement('li'); li.textContent = org.name; return li;
  }));
  document.title = panels[activePanel] + ' · OpenIRP';
  if (!selected && available.length === 1) {
    $('organization-select').value = available[0].id;
    $('organization-hint').textContent = `Resumen de ${available[0].name}.`;
    incidents.setOrganization(available[0].id);playbooks.setOrganization(available[0].id);
    void home.select(available[0].id);
  } else if (!selected) renderHome(home.state);
  updateAdminAccess();
  if (entering) window.scrollTo(0, 0);
  if (focus) $('home-title').focus({preventScroll:true});
}
function setBusy(value, action = '') {
  busy = value;
  $('submit').disabled = value;
  $('logout').disabled = value;
  $('home-logout').disabled = value;
  $('home-logout').textContent = value && action === 'logout' ? 'Cerrando sesión…' : 'Cerrar sesión';
  $('email').readOnly = value;
  $('password').readOnly = value;
  form.setAttribute('aria-busy', String(value));
  $('form-status').textContent = action === 'login' && value ? 'Comprobando tus datos…' : '';
  $('session-status').textContent = action === 'logout' && value ? 'Cerrando tu sesión…' : '';
  syncWorkControls();
}
function fieldError(id, text = '') {
  $(id).setAttribute('aria-invalid', String(Boolean(text)));
  $(id + '-error').textContent = text;
  $(id + '-error').hidden = !text;
}
for (const id of ['email', 'password']) $(id).addEventListener('input', () => fieldError(id));
$('toggle-password').addEventListener('click', () => {
  const visible = $('password').type === 'password';
  $('password').type = visible ? 'text' : 'password';
  $('toggle-password').textContent = visible ? 'Ocultar' : 'Mostrar';
  $('toggle-password').setAttribute('aria-pressed', String(visible));
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  notice('login-notice');
  $('email').value = $('email').value.trim();
  const emailError = !$('email').value ? 'Ingresa tu correo electrónico.' : !$('email').validity.valid ? 'Ingresa un correo electrónico válido.' : '';
  const passwordError = !$('password').value ? 'Ingresa tu contraseña.' : '';
  fieldError('email', emailError); fieldError('password', passwordError);
  if (emailError || passwordError) { $(emailError ? 'email' : 'password').focus(); return; }
  passwordHidden();
  setBusy(true, 'login');
  try {
    const available = await api.login($('email').value, $('password').value);
    showSession(available, await readAdminContext());
  }
  catch (error) {
    const message = error instanceof ApiError && error.status === 401
      ? 'No pudimos iniciar sesión con esos datos. Revisa tus credenciales o contacta al administrador.'
      : error instanceof ApiError && error.status === 400
        ? 'No se pudo validar la solicitud. Intenta iniciar sesión nuevamente.'
        : error instanceof ApiError && error.status === 429
          ? 'Se recibieron demasiados intentos. Espera antes de volver a intentarlo.'
          : 'No pudimos completar el acceso. Comprueba tu conexión y vuelve a intentarlo.';
    showLogin(message, false);
    $('password').focus();
  } finally { $('password').value = ''; passwordHidden(); setBusy(false); await restoreIncidentLink(); }
});
async function logout() {
  if (!leaveWork()) return;
  notice('home-notice'); setBusy(true, 'logout');
  try { await sessionActivity.pause(); await api.logout(); showLogin(); notice('login-notice', 'Cerraste tu sesión correctamente.'); }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) showLogin('Tu sesión ya no está activa. Inicia sesión nuevamente.');
    else notice('home-notice', 'No pudimos confirmar el cierre de sesión. Comprueba tu conexión y vuelve a intentarlo.');
  } finally { if(authenticated)sessionActivity.paused=false;setBusy(false); }
}
$('logout').addEventListener('click', logout);
$('home-logout').addEventListener('click', logout);
$('organization-select').addEventListener('change', () => {
  const selected = $('organization-select').value;
  if (!leaveWork()) {
    $('organization-select').value = incidents.state.organization;
    return;
  }
  closeDrafts();
  incidents.setOrganization(selected);playbooks.setOrganization(selected);
  if(activePanel==='playbooks')void playbooks.list();
  syncWorkControls();
  if(activePanel==='incidents')void incidents.list();
  $('organization-hint').textContent = selected ? `Resumen de ${organizations.find(o => o.id === selected)?.name ?? 'la organización'}.` : 'Selecciona una organización para consultar sus incidentes.';
  void home.select(selected);
  updateAdminAccess();
});
$('home-refresh').addEventListener('click', () => { void home.page(home.state.skip); });
$('previous-page').addEventListener('click', () => { void home.page(Math.max(0, home.state.skip - home.state.limit)); });
$('next-page').addEventListener('click', () => { if (home.state.nextSkip !== null) void home.page(home.state.nextSkip); });
$('incident-page-size').addEventListener('change', event => { void home.setPageSize(Number(event.target.value)); });
async function applyIncidentRoute(link) {
  if(!authenticated||!leaveWork())return false;
  if(!link){panel('home');return true;}
  const {organization,incident}=link;
  if(!organizations.some(org=>org.id===organization)){notice('home-notice','El enlace no está disponible para tu sesión.');return false;}
  $('organization-select').value=organization;
  if(incidents.state.organization!==organization){incidents.setOrganization(organization);playbooks.setOrganization(organization);void home.select(organization);}
  panel('incidents');
  if(incidents.state.item?.id!==incident||link.stage==='detail'||!link.stage)await incidents.open(incident);
  if(incidents.state.item?.id!==incident)return false;
  const target=stageTargets[link.stage??'detail'];
  if(target){
    const button=$(target);if(!button||button.disabled)return false;button.click();
    const desired=link.stage==='proposal'?'ai':link.stage;
    for(let n=0;n<200&&(/^(loading|saving)/.test(incidents.state.phase)||!incidents.state.phase.startsWith(desired));n++)await new Promise(resolve=>setTimeout(resolve,50));
    if(!incidents.state.phase.startsWith(desired))return false;
  }
  if(link.execution){
    await incidents.controller.executionDetail(link.execution);
    const run=incidents.state.executionRun;if(run?.id!==link.execution||!run.tasks.some(t=>t.id===link.task))return false;
    incidents.executionView.focusRun=run.id;incidents.executionView.focusTask=link.task;
    incidents.executionView.renderRun(run,incidents.state,incidents.saving);
  }
  syncWorkControls();return true;
}
async function restoreIncidentLink() {
  if(restoredIncidentLink||!authenticated||!initialIncidentLink)return;
  restoredIncidentLink=true;await incidentNavigation.navigate(initialIncidentLink);
}
async function readAdminContext() {
  try { return await administrationContext(api); }
  catch (error) {
    if (error.status === 401) throw error;
    return null;
  }
}
async function checkSession(focus = false) {
  if (busy || incidents.saving || drafts.saving || admin.saving) return;
  setBusy(true);
  try {
    const [available, context] = await Promise.all([api.organizations(), readAdminContext()]);
    showSession(available, context, focus);
  }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) showLogin(authenticated ? 'Tu sesión finalizó. Inicia sesión nuevamente.' : '', focus);
    else if (authenticated) {
      adminContext = null; admin.clear(); panel('home');
      home.clear(); incidents.clear();playbooks.clear();closeDrafts(); $('organization-select').replaceChildren(new Option('Vuelve a comprobar tu sesión', ''));
      notice('home-notice', 'No pudimos comprobar tu sesión. Recarga la página para volver a intentarlo.');
    }
    else showLogin('No pudimos conectar con el servicio. Puedes volver a intentarlo al iniciar sesión.', focus);
  } finally { setBusy(false); document.dispatchEvent(new Event('openirp:startup-complete')); await restoreIncidentLink(); }
}
document.addEventListener('visibilitychange', () => { if (authenticated && !document.hidden) void checkSession(); });
window.addEventListener('pageshow', event => { if (event.persisted) void checkSession(); });
// Check fixed-duration sessions without extending them or retrying credentials.
setInterval(() => { if (authenticated && !document.hidden) void checkSession(); }, 60000);
void checkSession();

mountIncidentSearch(home);
incidentNavigation=mountJourneyHistory(applyIncidentRoute);

maintenance.invitationPanel=new InvitationPanel(api,maintenance);
mountAccountAccess(api);

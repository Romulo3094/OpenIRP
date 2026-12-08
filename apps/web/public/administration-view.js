import { isUuid } from './home.js';
import { membershipChange, membershipPath, organizationBody, organizationReceipt, roles, statuses, validateMembership } from './administration-api.js';

const $ = id => document.getElementById('admin-' + id);
const text = (id, value) => { $(id).textContent = value; };
const codeMessages = {
  account_already_exists: 'El correo ya pertenece a una cuenta. El alta de organización requiere un correo nuevo.',
  duplicate_identity_or_slug: 'El identificador, el correo o la membresía ya existen. Comprueba los datos antes de continuar.',
  account_rejected: 'La cuenta inicial no cumple los requisitos de identidad. Revisa el correo y la contraseña.',
  invalid_user: 'La cuenta indicada no existe o está desactivada.',
  last_active_organization_administrator: 'Debe quedar al menos un administrador activo en la organización.',
  stale_membership: 'Esta membresía cambió. Actualiza la lista antes de volver a editarla.'
};
function messageFor(error, fallback) {
  return codeMessages[error.code] ?? ({
    400: 'Revisa los campos de la solicitud.',
    403: 'Tu cuenta ya no tiene permiso para esta operación.',
    404: 'La membresía ya no está disponible en esta organización.',
    409: 'La API rechazó el cambio por un conflicto. Actualiza los datos antes de reintentar.',
    429: 'Demasiadas solicitudes. Espera antes de reintentar.'
  })[error.status] ?? fallback;
}
function populate(select, values, placeholder) {
  select.replaceChildren(new Option(placeholder, ''), ...Object.entries(values).map(([id, label]) => new Option(label, id)));
}
function fields(form) { return Object.fromEntries(new FormData($(form))); }

export class AdministrationView {
  constructor(api, { expired, changed, sessionChanged, canSave }) {
    this.api = api;
    this.expired = expired;
    this.changed = changed;
    this.sessionChanged = sessionChanged;
    this.canSave = canSave;
    this.generation = 0;
    populate($('add-form').elements.role, roles, 'Selecciona un rol');
    populate($('edit-form').elements.role, roles, 'Selecciona un rol');
    populate($('edit-form').elements.status, statuses, 'Selecciona un estado');
    this.clear();
    $('create-form').addEventListener('submit', event => {
      event.preventDefault();
      void this.createOrganization();
    });
    $('add-form').addEventListener('submit', event => {
      event.preventDefault();
      void this.saveMembership(false);
    });
    $('edit-form').addEventListener('submit', event => {
      event.preventDefault();
      void this.saveMembership(true);
    });
    $('refresh').addEventListener('click', () => {
      if (!this.confirmEdit()) return;
      this.edit(null);
      void this.load();
    });
    $('cancel').addEventListener('click', () => {
      if (this.confirmEdit()) this.edit(null);
    });
  }

  get available() { return !!(this.context?.canCreateOrganization || this.context?.managedOrganizationIds.length); }
  get canManage() { return !!this.organization && this.context?.managedOrganizationIds.includes(this.organization.id); }
  get editingDirty() {
    const edit = $('edit-form').elements;
    return this.selected && (edit.role.value !== this.selected.role || edit.status.value !== this.selected.status);
  }
  confirmEdit() {
    return !this.editingDirty || window.confirm('Se descartarán los cambios de esta membresía. ¿Quieres continuar?');
  }
  confirmLeave() {
    if (this.saving) return false;
    if (!this.open) return true;
    const pending = [...new FormData($('create-form')).values(), ...new FormData($('add-form')).values()].some(value => value.trim());
    return !(pending || this.editingDirty) || window.confirm('Se descartarán los cambios administrativos sin guardar. ¿Quieres continuar?');
  }

  clear() { this.setAccess(null, null, false, true); }
  setAccess(context, organization, open, force = false) {
    const key = [context?.userId, context?.canCreateOrganization, organization?.id,
      context?.managedOrganizationIds.includes(organization?.id), open].join('/');
    this.context = context;
    this.organization = organization;
    this.open = open;
    if (!force && key === this.key) return;
    this.key = key;
    this.generation++;
    this.rows = null;
    this.selected = null;
    this.saving = false;
    this.loading = false;
    this.message = '';
    this.memberStatus = '';
    for (const id of ['create-form', 'add-form', 'edit-form']) $(id).reset();
    this.render();
    if (open && this.canManage) void this.load();
  }

  async load() {
    if (!this.open || !this.canManage || this.loading || this.saving) return;
    const generation = this.generation;
    const org = this.organization.id;
    this.loading = true;
    this.rows = null;
    this.selected = null;
    this.memberStatus = 'Consultando membresías…';
    this.render();
    try {
      const result = await this.api.request(membershipPath(org));
      if (generation !== this.generation) return;
      if (!Array.isArray(result) || new Set(result.map(row => row.id)).size !== result.length) throw new Error('Lista inválida.');
      this.rows = result.map(row => validateMembership(row, org)).sort((a, b) => (a.email ?? a.userId).localeCompare(b.email ?? b.userId));
      this.memberStatus = this.rows.length ? '' : 'No hay membresías registradas.';
    } catch (error) {
      if (generation !== this.generation) return;
      if (error.status === 401) return this.expired();
      this.memberStatus = messageFor(error, 'No se pudo consultar la lista. Actualiza para reintentar.');
      if (error.status === 403) this.sessionChanged();
    } finally {
      if (generation === this.generation) {
        this.loading = false;
        this.render();
      }
    }
  }

  edit(row) {
    this.selected = row;
    this.message = '';
    const controls = $('edit-form').elements;
    controls.role.value = row?.role ?? '';
    controls.status.value = row?.status ?? '';
    this.render();
    if (row) controls.role.focus();
  }

  async createOrganization() {
    if (!this.open || !this.context?.canCreateOrganization || this.saving || !this.canSave()) return;
    let body;
    try { body = organizationBody(fields('create-form')); }
    catch (error) { this.message = error.message; this.render(); return; }
    $('create-form').elements.password.value = '';
    await this.runWrite(async active => {
      const row = organizationReceipt(await this.api.jsonCommand('/api/organizations', 'POST', body, active), body);
      if (!active()) return;
      $('create-form').reset();
      this.message = 'Organización «' + row.name + '» creada junto a su primer administrador. La cuenta inicial ya puede iniciar sesión.';
    });
  }

  async saveMembership(editing) {
    if (!this.open || !this.canManage || !this.rows || this.saving || this.loading || !this.canSave() || (editing && !this.selected)) return;
    const org = this.organization.id;
    const selected = this.selected;
    const form = fields(editing ? 'edit-form' : 'add-form');
    let body;
    try {
      if (editing) body = membershipChange(selected, org, form.role, form.status);
      else {
        if (!isUuid(form.userId.trim()) || !Object.hasOwn(roles, form.role)) throw new Error('Ingresa el ID de una cuenta y selecciona su rol.');
        body = { userId: form.userId.trim().toLowerCase(), role: form.role };
      }
    } catch (error) { this.message = error.message; this.render(); return; }
    const succeeded = await this.runWrite(async active => {
      const row = validateMembership(await this.api.jsonCommand(membershipPath(org, editing ? selected.id : undefined),
        editing ? 'PATCH' : 'POST', body, active), org);
      if (row.role !== body.role || (editing ? row.id !== selected.id || row.userId !== selected.userId ||
        row.status !== body.status || row.updatedAt === null || row.updatedAt === selected.updatedAt :
        row.userId !== body.userId || row.status !== 'Active')) throw new Error('Cambio sin confirmar.');
      if (!active()) return;
      if (!editing) $('add-form').reset();
      this.selected = null;
      this.message = editing ? 'Membresía actualizada.' : 'Cuenta incorporada a la organización.';
    }, true);
    if (!succeeded) return;
    if (editing && selected.userId === this.context.userId && (body.role !== 'OrgAdmin' || body.status !== 'Active')) {
      this.rows = null;
      this.render();
      this.sessionChanged();
    } else await this.load();
  }

  async runWrite(write, membership = false) {
    const generation = this.generation;
    const active = () => generation === this.generation;
    this.saving = true;
    this.message = 'Guardando…';
    this.render();
    try {
      await write(active);
      return active();
    } catch (error) {
      if (!active()) return false;
      if (error.status === 401) { this.expired(); return false; }
      if (membership && (error.code === 'stale_membership' || ![400, 409, 429].includes(error.status))) {
        this.rows = null;
        this.selected = null;
      }
      this.message = messageFor(error, 'No se pudo confirmar el cambio. Comprueba el resultado antes de reintentar.');
      if (error.status === 403) this.sessionChanged();
      return false;
    } finally {
      if (active()) {
        this.saving = false;
        this.render();
      }
    }
  }

  render() {
    $('workspace').setAttribute('aria-busy', String(this.loading || this.saving));
    $('create').hidden = !this.open || !this.context?.canCreateOrganization;
    $('members').hidden = !this.open || !this.canManage;
    $('choose').hidden = !this.open || !this.context?.managedOrganizationIds.length || this.canManage;
    $('message').hidden = !this.open || !this.message || !!this.selected;
    $('edit-message').hidden = !this.open || !this.message || !this.selected;
    text('message', this.open && !this.selected ? this.message : '');
    text('edit-message', this.open && this.selected ? this.message : '');
    text('members-title', this.canManage ? 'Membresías · ' + this.organization.name : 'Membresías');
    text('member-status', this.memberStatus);
    $('rows').replaceChildren();
    for (const row of this.rows ?? []) {
      const li = document.createElement('li');
      const identity = document.createElement('strong');
      identity.textContent = (row.email ?? row.userId) + (row.userId === this.context.userId ? ' · Tu cuenta' : '');
      const info = document.createElement('p');
      info.textContent = roles[row.role] + ' · ' + statuses[row.status];
      const id = document.createElement('small');
      id.textContent = 'ID de cuenta · ' + row.userId;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = 'Editar membresía';
      button.setAttribute('aria-label', 'Editar membresía · ' + (row.email ?? row.userId));
      button.disabled = this.saving;
      button.addEventListener('click', () => { if (this.confirmEdit()) this.edit(row); });
      const copy=document.createElement('button');copy.type='button';copy.className='secondary';copy.textContent='Copiar ID de cuenta';copy.setAttribute('aria-label','Copiar ID de cuenta · '+(row.email??'miembro'));copy.disabled=this.saving;copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(row.userId);copy.textContent='ID copiado';}catch{copy.textContent='No se pudo copiar';}});
      li.append(identity, info, id, copy, button);
      $('rows').append(li);
    }
    $('add-form').hidden = !this.rows;
    $('edit-form').hidden = !this.selected;
    $('self-note').hidden = !this.selected || this.selected.userId !== this.context?.userId;
    text('edit-title', this.selected ? 'Editar membresía · ' + (this.selected.email ?? this.selected.userId) : 'Editar membresía');
    this.syncControls();
    this.changed();
  }

  syncControls() {
    for (const id of ['create-fields', 'add-fields', 'edit-fields', 'refresh']) {
      $(id).disabled = this.saving || this.loading || !this.canSave();
    }
  }
}

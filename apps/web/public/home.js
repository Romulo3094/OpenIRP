export const isUuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const statusLabels = { REGISTERED: 'Registrado', UNDER_EVALUATION: 'En evaluación', IN_RESPONSE: 'En respuesta', RESOLVED: 'Resuelto', CLOSED: 'Cerrado', DISCARDED: 'Descartado' };
export const severityLabels = { Low: 'Baja', Medium: 'Media', High: 'Alta', Critical: 'Crítica' };
export const incidentPageSizes = [5, 10, 25, 50, 100];
// Shared by interactive tables; the label is separate from the options for accessibility.
let pageSizeId = 0;
export function pageSizeControl(labelText, value, change) {
  const element=document.createElement('div');element.className='page-size';
  const label=document.createElement('label');label.textContent=labelText;
  const select=document.createElement('select');select.id='table-page-size-'+(++pageSizeId);label.htmlFor=select.id;
  for(const size of incidentPageSizes){const option=document.createElement('option');option.value=String(size);option.textContent=String(size);select.append(option);}
  select.value=String(value);select.addEventListener('change',()=>change(Number(select.value)));
  element.append(label,select);return {element,select};
}
export function tablePageSummary(skip,limit,count,total=null) {
  const page=Math.floor(skip/limit)+1;
  const pages=total===null?'':` de ${Math.max(1,Math.ceil(total/limit))}`;
  return `Página ${page}${pages} · `+(count?`Registros ${skip+1}–${skip+count}${total===null?'':` de ${total}`}`:'Sin registros en esta página');
}
export function summarize(items) {
  return { count: items.length, open: items.filter(i => !['CLOSED', 'DISCARDED'].includes(i.status)).length,
    urgent: items.filter(i => !['CLOSED', 'DISCARDED'].includes(i.status) && ['High', 'Critical'].includes(i.severity)).length,
    pending: items.filter(i => i.severity === null).length };
}
// Responses lose authority after a tenant/session change, even if they arrive late.
export class HomeController {
  #generation = 0;
  #allowed = new Set();
  constructor(api, render, expired) { this.filters={}; this.pageSize=incidentPageSizes[0]; this.api = api; this.render = render; this.expired = expired; this.state = this.empty(); }
  empty() { return { organization: '', phase: 'idle', items: [], totals:null, skip: 0, limit: this.pageSize, nextSkip: null, errorStatus: null, checkedAt: null }; }
  clear() { this.#generation++; this.#allowed.clear(); this.filters={}; this.pageSize=incidentPageSizes[0]; this.state = this.empty(); this.render(this.state); }
  async setPageSize(limit) {
    if (!incidentPageSizes.includes(limit)) throw new Error('Invalid page size');
    if (limit === this.pageSize) return;
    this.pageSize = limit;
    if (this.state.organization) return this.load(this.state.organization, 0);
    this.state = this.empty(); this.render(this.state);
  }
  setOrganizations(organizations) {
    this.#allowed = new Set(organizations.map(o => o.id));
    if (this.state.organization && !this.#allowed.has(this.state.organization)) {
      this.#generation++; this.state = this.empty(); this.render(this.state);
    }
  }
  async filter(filters) { if(!this.state.organization) return; this.filters={...filters};return this.load(this.state.organization,0); }
  async select(organization) {
    if(organization!==this.state.organization)this.filters={};
    if (!organization) { this.#generation++; this.state = this.empty(); this.render(this.state); return; }
    if (!this.#allowed.has(organization)) throw new Error('Organization is not available');
    return this.load(organization, 0);
  }
  async page(skip) {
    if (!this.state.organization || this.state.phase === 'loading') return;
    if (!Number.isInteger(skip) || skip < 0 || skip > 1000000) throw new Error('Invalid page');
    return this.load(this.state.organization, skip);
  }
  async load(organization, skip) {
    if (!this.#allowed.has(organization)) return;
    const generation = ++this.#generation;
    this.state = { ...this.empty(), organization, skip, phase: 'loading' }; this.render(this.state);
    try {
      const page = await (this.api.searchIncidents ? this.api.searchIncidents(organization,skip,{...this.filters,limit:this.pageSize}) : this.api.incidents(organization, skip, this.pageSize));
      if (generation !== this.#generation || !this.#allowed.has(organization)) return;
      this.state = { ...this.state, phase: 'ready', items: page.items, totals:page.totals??null, nextSkip: page.nextSkip, checkedAt: new Date() };
      this.render(this.state);
    } catch (error) {
      if (generation !== this.#generation) return;
      this.state = { ...this.state, phase: 'error', items: [], nextSkip: null, errorStatus: error.status ?? null }; this.render(this.state);
      if (error.status === 401) this.expired();
    }
  }
}

import { closureApi,validateClosureEvent } from './incident-closure-api.js';
import { riskApi } from './incident-risk-api.js';
import { workflowApi,validateWorkflowEvent } from './incident-workflow-api.js';
import { validateSeverity,validateClassificationEvent } from './incident-severity-api.js';
import { validateCriticality,validateCriticalityEvent,knownCriticality } from './incident-criticality-api.js';
import { contextFields,knownContext,validateContext } from './incident-context-api.js';
import { impactFields,knownImpact,validateImpact } from './incident-impact-api.js';
import { capabilityApi } from './incident-capabilities-api.js';
import { assetApi } from './incident-assets-api.js';
import { isUuid } from './home.js';
import { apiFailureMessage,draftValidationIssues } from './diagnostic-messages.js';
import { searchIncidents } from './incident-search.js';

export class ApiError extends Error {
  constructor(status, code = null,validation = []) { super(apiFailureMessage(status,code)); this.status = status; this.code = code; this.validation=validation; }
}

// The CSRF token lives only in memory. Authentication cookies remain HttpOnly.
export class AccessApi {
  #csrf;
  constructor(fetcher = globalThis.fetch.bind(globalThis)) { this.fetcher = fetcher; }
  async request(path, options = {}, timeoutMs = 12000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await this.fetcher(path, { ...options, credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: controller.signal });
      if (!response.ok) {
        let code = null,validation=[];
        if (response.headers?.get('content-type')?.startsWith('application/problem+json')) {
          const problem = await response.json().catch(() => null);
          validation=draftValidationIssues(problem?.errors);
          const title = typeof problem?.title === 'string' ? problem.title.split(':')[0] : '';
          if (/^[a-z_]{1,80}$/.test(title)) code = title;
        }
        throw new ApiError(response.status, code,validation);
      }
      return response.status === 204 ? null : await response.json();
    } finally { clearTimeout(timeout); }
  }
  async refreshCsrf() {
    this.#csrf = undefined;
    const response = await this.request('/api/auth/csrf');
    if (typeof response?.token !== 'string' || !response.token) throw new Error('Invalid CSRF response');
    this.#csrf = response.token;
  }
  async organizations() {
    const result = await this.request('/api/organizations');
    if (!Array.isArray(result) || result.some(o => typeof o?.id !== 'string' || typeof o?.name !== 'string')) throw new Error('Invalid organization response');
    return result;
  }
  async login(email, password) {
    // Obtain a fresh anonymous token for every explicit attempt; never retry a password automatically.
    await this.refreshCsrf();
    await this.request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': this.#csrf }, body: JSON.stringify({ email, password }) });
    // Rotate the token after the identity changes.
    await this.refreshCsrf();
    return this.organizations();
  }
  searchIncidents(organization,skip=0,filters={}) { return searchIncidents(this,organization,skip,filters); }
  async incidents(organization, skip = 0, limit = 50) {
    if (!isUuid(organization) || !Number.isInteger(skip) || skip < 0 || skip > 1000000 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Invalid incident query');
    const result = await this.request(`/api/organizations/${organization}/incidents?skip=${skip}&limit=${limit}`);
    if (!result || !Array.isArray(result.items) || result.items.length > limit ||
        !(result.nextSkip === null || (Number.isInteger(result.nextSkip) && result.nextSkip === skip + limit && result.nextSkip <= 1000000)) ||
        result.items.some(i => !isUuid(i?.id) || i.organizationId?.toLowerCase() !== organization.toLowerCase() || typeof i.title !== 'string' || typeof i.status !== 'string' ||
          !['Low', 'Medium', 'High', 'Critical', null].includes(i.severity) || !Number.isFinite(Date.parse(i.createdAt)))) throw new Error('Invalid incident response');
    return result;
  }
  async categories(skip = 0) {
    if (!Number.isInteger(skip) || skip < 0 || skip > 1000000) throw new Error('Invalid category query');
    const result = await this.request(`/api/catalogs/incident-categories?skip=${skip}&limit=100`);
    if (!result || !Array.isArray(result.items) || result.items.length > 100 ||
        !(result.nextSkip === null || (Number.isSafeInteger(result.nextSkip) && result.nextSkip === skip + 100 && result.nextSkip <= 1000000)) ||
        result.items.some(c => !isUuid(c?.id) || typeof c.name !== 'string' || c.isActive !== true)) throw new Error('Invalid category response');
    return result;
  }
  async incident(organization, incident) {
    if (!isUuid(organization) || !isUuid(incident)) throw new Error('Invalid incident scope');
    const result = await this.request(`/api/organizations/${organization}/incidents/${incident}`);
    return validateIncident(result, organization, incident);
  }
  async incidentEvents(organization, incident, afterRevision = 0) {
    if (!isUuid(organization) || !isUuid(incident) || !Number.isSafeInteger(afterRevision) || afterRevision < 0) throw new Error('Invalid history scope');
    const result = await this.request(`/api/organizations/${organization}/incidents/${incident}/events?afterRevision=${afterRevision}&limit=50`);
    if (!result || !Array.isArray(result.items) || result.items.length > 50) throw new Error('Invalid history response');
    let last = afterRevision;
    for (const event of result.items) {
      if (!isUuid(event?.id) || event.incidentId?.toLowerCase() !== incident.toLowerCase() || !Number.isSafeInteger(event.revision) || event.revision <= last ||
          typeof event.action !== 'string' || !(event.reason === null || typeof event.reason === 'string') || !Number.isFinite(Date.parse(event.occurredAt))) throw new Error('Invalid history response');
      if(event.action==='IMPACT_ASSESSED'&&Object.keys(impactFields).some(field=>!knownImpact(event[field])))throw new Error('Invalid CIA history snapshot');
      if(event.action==='CONTEXT_ASSESSED'&&Object.keys(contextFields).some(field=>!knownContext(field,event[field])))throw new Error('Invalid context history snapshot');
      if(event.action==='CRITICALITY_ASSESSED')validateCriticalityEvent(event);
      validateClassificationEvent(event);
        validateWorkflowEvent(event);
        validateClosureEvent(event);
      last = event.revision;
    }
    if (!(result.nextAfterRevision === null || (result.items.length > 0 && result.nextAfterRevision === last))) throw new Error('Invalid history cursor');
    return result;
  }
  async createIncident(organization, fields) {
    if (!isUuid(organization) || !isUuid(fields.categoryId) || typeof fields.title !== 'string' || !fields.title.trim() || fields.title.length > 200 ||
        !(fields.description === null || (typeof fields.description === 'string' && fields.description.length <= 4000))) throw new Error('Invalid incident fields');
    await this.refreshCsrf();
    const result = await this.request(`/api/organizations/${organization}/incidents`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': this.#csrf },
      body: JSON.stringify({ categoryId: fields.categoryId, title: fields.title.trim(), description: fields.description }) });
    return validateIncident(result, organization);
  }
  async incidentChangeContext(organization, incident) {
    if(!isUuid(organization)||!isUuid(incident))throw new Error('Invalid incident scope');
    const result=await this.request(`/api/organizations/${organization}/incidents/${incident}/edit-context`);
    validateIncident(result?.incident,organization,incident);
    if(typeof result.canEdit!=='boolean'||typeof result.canAssign!=='boolean')throw new Error('Invalid change context');
    return result;
  }
  async incidentAssignees(organization, incident, skip=0) {
    if(!isUuid(organization)||!isUuid(incident)||!Number.isInteger(skip)||skip<0||skip>1000000)throw new Error('Invalid assignee scope');
    const result=await this.request(`/api/organizations/${organization}/incidents/${incident}/assignees?skip=${skip}&limit=50`);
    if(!result||result.organizationId?.toLowerCase()!==organization.toLowerCase()||result.incidentId?.toLowerCase()!==incident.toLowerCase()||
        !Number.isSafeInteger(result.incidentRevision)||result.incidentRevision<1||!Array.isArray(result.items)||result.items.length>50||
        !(result.nextSkip===null||Number.isSafeInteger(result.nextSkip)&&result.nextSkip===skip+50&&result.nextSkip<=1000000)||
        result.items.some(m=>!isUuid(m?.membershipId)||typeof m.email!=='string'||!['OrgAdmin','Analyst'].includes(m.role))||
        new Set(result.items.map(m=>m.membershipId)).size!==result.items.length)throw new Error('Invalid assignee response');
    return result;
  }
  async changeIncident(organization, incident, expectedRevision, mode, fields) {
    if(!isUuid(organization)||!isUuid(incident)||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||expectedRevision>=Number.MAX_SAFE_INTEGER||
        !['edit','assignment'].includes(mode)||typeof fields.reason!=='string'||!fields.reason.trim()||fields.reason.length>2000)throw new Error('Invalid incident change');
    let body;
    if(mode==='edit'){
      if(!isUuid(fields.categoryId)||typeof fields.title!=='string'||!fields.title.trim()||fields.title.length>200||!(fields.description===null||typeof fields.description==='string'&&fields.description.length<=4000))throw new Error('Invalid edit fields');
      body={categoryId:fields.categoryId,title:fields.title.trim(),description:fields.description,reason:fields.reason.trim(),expectedRevision};
    } else {
      if(fields.assignedMembershipId!==null&&!isUuid(fields.assignedMembershipId))throw new Error('Explicit assignee or null required');
      body={assignedMembershipId:fields.assignedMembershipId,reason:fields.reason.trim(),expectedRevision};
    }
    await this.refreshCsrf();
    const result=validateIncident(await this.request(`/api/organizations/${organization}/incidents/${incident}`+(mode==='assignment'?'/assignment':''),{
      method:'PUT',headers:{'Content-Type':'application/json','X-CSRF-TOKEN':this.#csrf},body:JSON.stringify(body)
    }),organization,incident);
    if(result.revision!==expectedRevision+1)throw new Error('Unconfirmed change revision');
    return result;
  }
  async incidentImpact(organization,incident) {
    return validateImpact(await this.incident(organization,incident));
  }
  async incidentImpactContext(organization,incident) {
    const ctx=await this.incidentChangeContext(organization,incident);validateImpact(ctx.incident);return ctx;
  }
  async assessIncidentImpact(organization,incident,expectedRevision,fields) {
    if(!isUuid(organization)||!isUuid(incident)||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||expectedRevision>=Number.MAX_SAFE_INTEGER||Object.keys(impactFields).some(field=>!knownImpact(fields[field]))||typeof fields.reason!=='string'||!fields.reason.trim()||fields.reason.length>2000)throw new Error('Invalid CIA command');
    const body={confidentialityImpact:fields.confidentialityImpact,integrityImpact:fields.integrityImpact,availabilityImpact:fields.availabilityImpact,reason:fields.reason.trim(),expectedRevision};
    const result=validateImpact(validateIncident(await this.incidentCommand(`/api/organizations/${organization}/incidents/${incident}/impact`,'PUT',body),organization,incident));
    if(result.revision!==expectedRevision+1||Object.keys(impactFields).some(field=>result[field]!==body[field]))throw new Error('Unconfirmed CIA assessment');return result;
  }
  async incidentContext(organization,incident) {
    return validateContext(await this.incident(organization,incident));
  }
  async incidentContextEdit(organization,incident) {
    const ctx=await this.incidentChangeContext(organization,incident);validateContext(ctx.incident);return ctx;
  }
  async assessIncidentContext(organization,incident,expectedRevision,fields) {
    if(!isUuid(organization)||!isUuid(incident)||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||expectedRevision>=Number.MAX_SAFE_INTEGER||Object.keys(contextFields).some(field=>!knownContext(field,fields[field]))||typeof fields.reason!=='string'||!fields.reason.trim()||fields.reason.length>2000)throw new Error('Invalid context command');
    const body={scope:fields.scope,operationalImpact:fields.operationalImpact,reason:fields.reason.trim(),expectedRevision};
    const result=validateContext(validateIncident(await this.incidentCommand(`/api/organizations/${organization}/incidents/${incident}/context`,'PUT',body),organization,incident));
    if(result.revision!==expectedRevision+1||Object.keys(contextFields).some(field=>result[field]!==body[field]))throw new Error('Unconfirmed operational context');return result;
  }
  async incidentCriticality(organization,incident) {
    return validateCriticality(await this.incident(organization,incident));
  }
  async incidentCriticalityEdit(organization,incident) {
    const ctx=await this.incidentChangeContext(organization,incident);validateCriticality(ctx.incident);return ctx;
  }
  async assessIncidentCriticality(organization,incident,expectedRevision,fields) {
    if(!isUuid(organization)||!isUuid(incident)||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||expectedRevision>=Number.MAX_SAFE_INTEGER||!knownCriticality(fields.assessedCriticality)||!(fields.reevaluationJustification===null||typeof fields.reevaluationJustification==='string'&&fields.reevaluationJustification.length<=2000)||typeof fields.reason!=='string'||!fields.reason.trim()||fields.reason.length>2000)throw new Error('Invalid criticality command');
    const body={assessedCriticality:fields.assessedCriticality,reevaluationJustification:fields.reevaluationJustification?.trim()||null,reason:fields.reason.trim(),expectedRevision};
    const result=validateCriticality(validateIncident(await this.incidentCommand(`/api/organizations/${organization}/incidents/${incident}/criticality`,'PUT',body),organization,incident));
    if(result.revision!==expectedRevision+1||result.criticalityAssessedAtRevision!==result.revision||result.assessedCriticality!==body.assessedCriticality)throw new Error('Unconfirmed criticality assessment');return result;
  }
  async incidentSeverity(organization,incident) {
    return validateSeverity(await this.incident(organization,incident));
  }
  async incidentSeverityEdit(organization,incident) {
    const ctx=await this.incidentChangeContext(organization,incident);validateSeverity(ctx.incident);return ctx;
  }
  async assessIncidentSeverity(organization,incident,base,fields) {
    validateSeverity(base);
    if(!isUuid(organization)||!isUuid(incident)||base.id?.toLowerCase()!==incident.toLowerCase()||base.organizationId?.toLowerCase()!==organization.toLowerCase()||!Number.isSafeInteger(base.revision)||base.revision<1||base.revision>=Number.MAX_SAFE_INTEGER||typeof fields.reason!=='string'||!fields.reason.trim()||fields.reason.length>2000)throw new Error('Invalid severity command');
    const result=validateSeverity(validateIncident(await this.incidentCommand(`/api/organizations/${organization}/incidents/${incident}/severity`,'PUT',{reason:fields.reason.trim(),expectedRevision:base.revision}),organization,incident));
    const rank=value=>[null,'Low','Medium','High','Critical'].indexOf(value);
    if(result.revision!==base.revision+1||result.severityAssessedAtRevision!==result.revision||result.severityRuleVersion!=='openirp-severity-v1'||rank(result.maximumSeverityReached)<rank(base.maximumSeverityReached))throw new Error('Unconfirmed severity calculation');return result;
  }
  async incidentCommand(path,method,body) {
    return this.jsonCommand(path, method, body);
  }
  async jsonCommand(path, method, body, isCurrent = () => true, timeoutMs) {
    await this.refreshCsrf();
    if (!isCurrent()) throw new Error('Command context changed');
    return this.request(path,{method,headers:{'Content-Type':'application/json','X-CSRF-TOKEN':this.#csrf},body:JSON.stringify(body)},timeoutMs);
  }
  async multipartCommand(path, form, isCurrent) {
    await this.refreshCsrf();
    if (!isCurrent()) throw new Error('Command context changed');
    return this.request(path, { method: 'POST', headers: { 'X-CSRF-TOKEN': this.#csrf }, body: form });
  }
  async logout() {
    await this.refreshCsrf();
    await this.request('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-TOKEN': this.#csrf } });
    this.#csrf = undefined;
  }
}

function validateIncident(item, organization, incident = null) {
  if (!item || !isUuid(item.id) || item.organizationId?.toLowerCase() !== organization.toLowerCase() ||
      (incident && item.id.toLowerCase() !== incident.toLowerCase()) || !isUuid(item.categoryId) ||
      typeof item.title !== 'string' || !(item.description === null || typeof item.description === 'string') ||
      !Number.isSafeInteger(item.revision) || item.revision < 1 || typeof item.status !== 'string' ||
      !['Low','Medium','High','Critical',null].includes(item.severity) || !Number.isFinite(Date.parse(item.createdAt))) throw new Error('Invalid incident detail');
  return item;
}

Object.assign(AccessApi.prototype,assetApi);

Object.assign(AccessApi.prototype,capabilityApi);

Object.assign(AccessApi.prototype,workflowApi);

Object.assign(AccessApi.prototype,riskApi);

Object.assign(AccessApi.prototype,closureApi);

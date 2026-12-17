import https from 'node:https';
import { validSearchParams } from './public/incident-search.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const publicDir = new URL('./public/', import.meta.url);
const files = new Map([
  ['/diagnostic-messages.js', ['diagnostic-messages.js', 'text/javascript; charset=utf-8']],
  ['/change-comparison.js', ['change-comparison.js', 'text/javascript; charset=utf-8']],
  ['/incident-report.js', ['incident-report.js', 'text/javascript; charset=utf-8']],
  ['/account-access.js', ['account-access.js', 'text/javascript; charset=utf-8']],
  ['/incident-navigation.js', ['incident-navigation.js', 'text/javascript; charset=utf-8']],
  ['/incident-search.js', ['incident-search.js', 'text/javascript; charset=utf-8']],
  ['/boot.js', ['boot.js', 'text/javascript; charset=utf-8']],
  ['/maintenance.js', ['maintenance.js', 'text/javascript; charset=utf-8']],
  ['/workbench.js', ['workbench.js', 'text/javascript; charset=utf-8']],
  ['/session-activity.js', ['session-activity.js', 'text/javascript; charset=utf-8']],
  ['/ux.css', ['ux.css', 'text/css; charset=utf-8']],
  ['/ux.js', ['ux.js', 'text/javascript; charset=utf-8']],
  ['/administration-view.js', ['administration-view.js', 'text/javascript; charset=utf-8']],
  ['/administration-api.js', ['administration-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-ai-view.js', ['incident-ai-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-ai.js', ['incident-ai.js', 'text/javascript; charset=utf-8']],
  ['/incident-ai-api.js', ['incident-ai-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-evidence-view.js', ['incident-evidence-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-evidence.js', ['incident-evidence.js', 'text/javascript; charset=utf-8']],
  ['/incident-evidence-api.js', ['incident-evidence-api.js', 'text/javascript; charset=utf-8']],
  ['/execution-controls.js', ['execution-controls.js', 'text/javascript; charset=utf-8']],
  ['/execution-controls-view.js', ['execution-controls-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-execution-tasks.js', ['incident-execution-tasks.js', 'text/javascript; charset=utf-8']],
  ['/incident-executions.js', ['incident-executions.js', 'text/javascript; charset=utf-8']],
  ['/incident-execution-view.js', ['incident-execution-view.js', 'text/javascript; charset=utf-8']],
  ['/playbook-clones.js', ['playbook-clones.js', 'text/javascript; charset=utf-8']],
  ['/playbook-versions.js', ['playbook-versions.js', 'text/javascript; charset=utf-8']],
  ['/playbook-reviews.js', ['playbook-reviews.js', 'text/javascript; charset=utf-8']],
  ['/playbook-controls.js', ['playbook-controls.js', 'text/javascript; charset=utf-8']],
  ['/playbook-drafts.js', ['playbook-drafts.js', 'text/javascript; charset=utf-8']],
  ['/playbook-draft-view.js', ['playbook-draft-view.js', 'text/javascript; charset=utf-8']],
  ['/playbooks.css', ['playbooks.css', 'text/css; charset=utf-8']],
  ['/playbooks.js', ['playbooks.js', 'text/javascript; charset=utf-8']],
  ['/playbook-view.js', ['playbook-view.js', 'text/javascript; charset=utf-8']],
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/api.js', ['api.js', 'text/javascript; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/home.js', ['home.js', 'text/javascript; charset=utf-8']],
  ['/home.css', ['home.css', 'text/css; charset=utf-8']],
  ['/incidents.js', ['incidents.js', 'text/javascript; charset=utf-8']],
  ['/incident-closure-api.js', ['incident-closure-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-closure.js', ['incident-closure.js', 'text/javascript; charset=utf-8']],
  ['/incident-closure-view.js', ['incident-closure-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-risk-api.js', ['incident-risk-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-risk.js', ['incident-risk.js', 'text/javascript; charset=utf-8']],
  ['/incident-risk-view.js', ['incident-risk-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-workflow-api.js', ['incident-workflow-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-workflow.js', ['incident-workflow.js', 'text/javascript; charset=utf-8']],
  ['/incident-workflow-view.js', ['incident-workflow-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-severity-api.js', ['incident-severity-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-severity.js', ['incident-severity.js', 'text/javascript; charset=utf-8']],
  ['/incident-severity-view.js', ['incident-severity-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-criticality-api.js', ['incident-criticality-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-criticality.js', ['incident-criticality.js', 'text/javascript; charset=utf-8']],
  ['/incident-criticality-view.js', ['incident-criticality-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-context-api.js', ['incident-context-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-context.js', ['incident-context.js', 'text/javascript; charset=utf-8']],
  ['/incident-context-view.js', ['incident-context-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-impact-api.js', ['incident-impact-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-impact.js', ['incident-impact.js', 'text/javascript; charset=utf-8']],
  ['/incident-impact-view.js', ['incident-impact-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-capabilities-api.js', ['incident-capabilities-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-capabilities.js', ['incident-capabilities.js', 'text/javascript; charset=utf-8']],
  ['/incident-capabilities-view.js', ['incident-capabilities-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-assets-api.js', ['incident-assets-api.js', 'text/javascript; charset=utf-8']],
  ['/incident-assets.js', ['incident-assets.js', 'text/javascript; charset=utf-8']],
  ['/incident-assets-view.js', ['incident-assets-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-change-view.js', ['incident-change-view.js', 'text/javascript; charset=utf-8']],
  ['/incident-view.js', ['incident-view.js', 'text/javascript; charset=utf-8']],
  ['/incidents.css', ['incidents.css', 'text/css; charset=utf-8']],
  ['/mark.svg', ['mark.svg', 'image/svg+xml']]
]);
const routes = new Map([
  ['/api/auth/session', 'GET'], ['/api/auth/session/activity', 'POST'],
  ['/api/auth/csrf', 'GET'], ['/api/auth/login', 'POST'],
  ['/api/auth/logout', 'POST'], ['/api/organizations', 'GET']
]);
const headers = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const privatePlaybooks = '/api/organizations/' + uuid + '/playbooks';
const draftRoot = new RegExp('^' + privatePlaybooks + '$', 'i');
const draftDetail = new RegExp('^' + privatePlaybooks + '/' + uuid + '$', 'i');
const draftWrite = new RegExp('^' + privatePlaybooks + '/' + uuid + '/draft$', 'i');

const cloneWrite = new RegExp('^' + privatePlaybooks + '/clones$', 'i');
const cloneOrigin = new RegExp('^' + privatePlaybooks + '/' + uuid + '/origin$', 'i');
const reviewRoot = privatePlaybooks + '/' + uuid;
const reviewSubmit = new RegExp('^' + reviewRoot + '/versions/' + uuid + '/review-requests$', 'i');
const reviewDecision = new RegExp('^' + reviewRoot + '/versions/' + uuid + '/review-requests/' + uuid + '$', 'i');
const versions = new RegExp('^' + reviewRoot + '/versions$', 'i');
const versionDetail = new RegExp('^' + reviewRoot + '/versions/' + uuid + '$', 'i');
const versionWithdraw = new RegExp('^' + reviewRoot + '/versions/' + uuid + '/withdrawals$', 'i');
const reviewHistory = new RegExp('^' + reviewRoot + '/reviews$', 'i');

const executionRoot = '/api/organizations/' + uuid + '/incidents/' + uuid + '/executions';
const executionList = new RegExp('^' + executionRoot + '$', 'i');
const executionTaskWrite = new RegExp('^' + executionRoot + '/' + uuid + '/tasks/' + uuid + '/(?:assignment|state)$', 'i');
const runRoot = executionRoot + '/' + uuid;
const runTask = runRoot + '/tasks/' + uuid;
const taskControls = runTask + '/(?:approvals|skip-authorizations|dependencies/' + uuid + '/exceptions)';
const executionControlHistory = new RegExp('^(?:' + taskControls + '|' + runRoot + '/events)$', 'i');
const executionControlCommand = new RegExp('^(?:' + taskControls + '/' + uuid + '/decision|' + runRoot +
  '/(?:completion|cancellation|security-holds/' + uuid + '/decision)|' +
  runTask + '/dependencies/' + uuid + '/exceptions/' + uuid + '/revocation)$', 'i');
const executionControlRead = new RegExp('^(?:' + runRoot + '/security-hold|' + runTask + '/dependency-readiness)$', 'i');
const executionControlRequest = new RegExp('^' + taskControls + '$', 'i');
const executionDetail = new RegExp('^' + executionRoot + '/' + uuid + '$', 'i');

const evidenceRoot = '/api/organizations/' + uuid + '/incidents/' + uuid + '/evidence';
const evidenceList = new RegExp('^' + evidenceRoot + '$', 'i');
const evidenceItem = evidenceRoot + '/' + uuid;
const evidenceUpload = new RegExp('^' + evidenceRoot + '/files$', 'i');
const evidenceDownload = new RegExp('^' + evidenceItem + '/file/download$', 'i');
const evidenceRead = new RegExp('^(?:' + evidenceItem + '(?:/file|/file/download)?|' + runRoot + '/evidence-readiness)$', 'i');
const evidenceHistory = new RegExp('^(?:' + evidenceItem + '/(?:file/)?events|' + runRoot + '/operational-reviews)$', 'i');
const evidenceWrite = new RegExp('^(?:' + evidenceItem + '/(?:withdrawal|file/(?:recovery|verification))|' + runTask + '/operational-reviews)$', 'i');

const aiIncident = '/api/organizations/' + uuid + '/incidents/' + uuid;
const aiGenerate = new RegExp('^(?:' + runTask + '/(?:assistance|adaptation)|' + aiIncident + '/(?:summaries|playbook-proposals))$', 'i');
const aiHistory = new RegExp('^(?:' + runTask + '/assistance-assessments|' + aiIncident + '/(?:summaries|playbook-proposals))$', 'i');
const aiRead = new RegExp('^(?:' + runTask + '/(?:assistance-context|adaptation-context|assistance-assessments/' + uuid + ')|' +
  aiIncident + '/(?:summary-context|(?:summaries|playbook-proposals)/' + uuid + '))$', 'i');
const aiProposalContext = new RegExp('^' + aiIncident + '/playbook-proposal-context$', 'i');
const aiDecision = new RegExp('^(?:' + runTask + '/assistance-assessments/' + uuid + '/review|' +
  aiIncident + '/(?:summaries/' + uuid + '/review|playbook-proposals/' + uuid + '/(?:reject|convert)))$', 'i');
const uuidValue = new RegExp('^' + uuid + '$', 'i');

function boundedQuery(url, cursor, maximum) {
  for (const [key, value] of url.searchParams) {
    if (![cursor, 'limit'].includes(key) || url.searchParams.getAll(key).length !== 1 || !/^(0|[1-9][0-9]*)$/.test(value)) return false;
  }
  const after = Number(url.searchParams.get(cursor) ?? 0);
  const limit = Number(url.searchParams.get('limit') ?? 50);
  return after <= maximum && limit >= 1 && limit <= 100;
}

const membershipRoot = '/api/organizations/' + uuid + '/memberships';
const membershipList = new RegExp('^' + membershipRoot + '$', 'i');
const membershipDetail = new RegExp('^' + membershipRoot + '/' + uuid + '$', 'i');

export function resolveRoute(url, requestedMethod = 'GET') {
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/playbook-recommendations$`,'i').test(url.pathname))return url.search||requestedMethod!=='GET'?null:'GET';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/journey$`,'i').test(url.pathname))return url.search?null:'GET';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/report$`,'i').test(url.pathname))return url.searchParams.size===1&&url.searchParams.has('revision')&&/^[1-9][0-9]*$/.test(url.searchParams.get('revision'))&&Number.isSafeInteger(Number(url.searchParams.get('revision')))?'GET':null;
  if(['/api/access/recover','/api/access/reset','/api/access/invitations/context','/api/access/invitations/accept'].includes(url.pathname))return url.search?null:'POST';
  if(new RegExp(`^/api/organizations/${uuid}/invitations/${uuid}/revocations$`,'i').test(url.pathname))return url.search?null:'POST';
  if(new RegExp(`^/api/organizations/${uuid}/invitations$`,'i').test(url.pathname)){
    if(requestedMethod==='POST')return url.search?null:'POST';
    for(const [k,v]of url.searchParams)if(!['skip','limit'].includes(k)||url.searchParams.getAll(k).length!==1||!/^(0|[1-9][0-9]*)$/.test(v))return null;
    const skip=Number(url.searchParams.get('skip')??0),limit=Number(url.searchParams.get('limit')??50);return skip<=1000000&&limit>=1&&limit<=100?'GET':null;
  }
  if(new RegExp(`^/api/organizations/${uuid}/incidents/search$`,'i').test(url.pathname))return validSearchParams(url.searchParams)?'GET':null;
  if(/^\/api\/health\/(live|ready)$/.test(url.pathname))return url.search?null:'GET';
  if (/^\/api\/platform\/playbooks(?:\/|$)/.test(url.pathname)) {
    if (/\/(?:clones|origin)(?:\/|$)/.test(url.pathname)) return undefined;
    const mapped = new URL(url);
    mapped.pathname = url.pathname.replace('/api/platform/playbooks','/api/organizations/00000000-0000-4000-8000-000000000001/playbooks');
    return resolveRoute(mapped, requestedMethod);
  }
  if (new RegExp(`^/api/users/${uuid}/status$`,'i').test(url.pathname)) return url.search ? null : 'PATCH';
  if (new RegExp(`^/api/catalogs/(?:incident-categories|capabilities)/${uuid}$`,'i').test(url.pathname)) return url.search ? null : 'PUT';
  if (new RegExp(`^/api/organizations/${uuid}/assets/${uuid}$`,'i').test(url.pathname)) return url.search ? null : requestedMethod==='PUT'?'PUT':'GET';
  if (new RegExp(`^/api/organizations/${uuid}/capabilities/${uuid}$`,'i').test(url.pathname)) return url.search ? null : 'PUT';
  if (new RegExp(`^/api/organizations/${uuid}/capabilities$`,'i').test(url.pathname)) {
    for (const [key,value] of url.searchParams) if (!['skip','limit'].includes(key) || url.searchParams.getAll(key).length!==1 || !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    const skip=Number(url.searchParams.get('skip')??0),limit=Number(url.searchParams.get('limit')??50);
    return skip<=1000000&&limit>=1&&limit<=100?'GET':null;
  }
  if (new RegExp(`^/api/organizations/${uuid}/assets$`,'i').test(url.pathname) && requestedMethod==='POST') return url.search?null:'POST';

  if (url.pathname === '/api/organizations/administration-context') return url.search ? null : 'GET';
  if (url.pathname === '/api/organizations' && requestedMethod === 'POST') return url.search ? null : 'POST';
  if (membershipList.test(url.pathname)) return url.search ? null : requestedMethod === 'POST' ? 'POST' : 'GET';
  if (membershipDetail.test(url.pathname)) return url.search ? null : 'PATCH';
  if (aiDecision.test(url.pathname)) return url.search ? null : 'POST';
  if (aiGenerate.test(url.pathname) && (requestedMethod === 'POST' || !aiHistory.test(url.pathname))) return url.search ? null : 'POST';
  if (aiHistory.test(url.pathname)) return boundedQuery(url, 'skip', 1000000) ? 'GET' : null;
  if (aiRead.test(url.pathname)) return url.search ? null : 'GET';
  if (aiProposalContext.test(url.pathname)) {
    return [...url.searchParams].length === 2 && ['playbook', 'version'].every(key =>
      url.searchParams.getAll(key).length === 1 && uuidValue.test(url.searchParams.get(key))) ? 'GET' : null;
  }
  if (evidenceUpload.test(url.pathname) || evidenceWrite.test(url.pathname)) return url.search ? null : 'POST';
  if (evidenceRead.test(url.pathname)) return url.search ? null : 'GET';
  if (evidenceHistory.test(url.pathname)) return boundedQuery(url, 'afterRevision', Number.MAX_SAFE_INTEGER) ? 'GET' : null;
  if (evidenceList.test(url.pathname)) {
    if (requestedMethod === 'POST') return url.search ? null : 'POST';
    return boundedQuery(url, 'skip', 1000000) ? 'GET' : null;
  }
  if (executionControlCommand.test(url.pathname)) return url.search ? null : 'POST';
  if (executionControlRead.test(url.pathname)) return url.search ? null : 'GET';
  if (executionControlHistory.test(url.pathname)) {
    if (requestedMethod === 'POST' && executionControlRequest.test(url.pathname)) return url.search ? null : 'POST';
    for (const [key, value] of url.searchParams) {
      if (!['afterRevision', 'limit'].includes(key) || url.searchParams.getAll(key).length !== 1 ||
          !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    }
    const after = Number(url.searchParams.get('afterRevision') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 50);
    return Number.isSafeInteger(after) && limit >= 1 && limit <= 100 ? 'GET' : null;
  }
  if (executionTaskWrite.test(url.pathname)) return url.search ? null : 'PUT';
  if (executionDetail.test(url.pathname)) return url.search ? null : 'GET';
  if (executionList.test(url.pathname)) {
    if (requestedMethod === 'POST') return url.search ? null : 'POST';
    for (const [key, value] of url.searchParams) {
      if (!['skip', 'limit'].includes(key) || url.searchParams.getAll(key).length !== 1 ||
          !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    }
    const skip = Number(url.searchParams.get('skip') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 50);
    return skip <= 1000000 && limit >= 1 && limit <= 100 ? 'GET' : null;
  }
  if (draftRoot.test(url.pathname) && requestedMethod === 'POST') return url.search ? null : 'POST';
  if (draftDetail.test(url.pathname) || cloneOrigin.test(url.pathname)) return url.search ? null : 'GET';
  if (cloneWrite.test(url.pathname)) return url.search ? null : 'POST';
  if (draftWrite.test(url.pathname) || reviewDecision.test(url.pathname)) return url.search ? null : 'PUT';
  if (reviewSubmit.test(url.pathname) || versionWithdraw.test(url.pathname)) return url.search ? null : 'POST';
  if (versionDetail.test(url.pathname)) return url.search ? null : 'GET';
  if (versions.test(url.pathname)) {
    if (requestedMethod === 'POST') return url.search ? null : 'POST';
    for (const [key, value] of url.searchParams) {
      if (!['afterNumber', 'limit'].includes(key) || url.searchParams.getAll(key).length !== 1 ||
          !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    }
    const after = Number(url.searchParams.get('afterNumber') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 50);
    return after <= 2147483647 && limit >= 1 && limit <= 100 ? 'GET' : null;
  }
  if (reviewHistory.test(url.pathname)) {
    for (const [key, value] of url.searchParams) {
      if (!['afterRevision', 'limit'].includes(key) || url.searchParams.getAll(key).length !== 1 ||
          !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    }
    const after = Number(url.searchParams.get('afterRevision') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 50);
    return Number.isSafeInteger(after) && limit >= 1 && limit <= 100 ? 'GET' : null;
  }
  if(draftRoot.test(url.pathname)||new RegExp(`^/api/(?:playbooks/public|organizations/${uuid}/playbooks/published)$`,'i').test(url.pathname)){
    for(const [key,value] of url.searchParams)if(!['skip','limit'].includes(key)||url.searchParams.getAll(key).length!==1||!/^(0|[1-9][0-9]*)$/.test(value))return null;
    const skip=Number(url.searchParams.get('skip')??0),limit=Number(url.searchParams.get('limit')??50);
    return skip<=1000000&&limit>=1&&limit<=100?'GET':null;
  }
  if(new RegExp(`^/api/(?:playbooks/public|organizations/${uuid}/playbooks)/${uuid}/current$`,'i').test(url.pathname))return url.search?null:'GET';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/impact$`,'i').test(url.pathname))return url.search?null:'PUT';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/context$`,'i').test(url.pathname))return url.search?null:'PUT';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/criticality$`,'i').test(url.pathname))return url.search?null:'PUT';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/severity$`,'i').test(url.pathname))return url.search?null:'PUT';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/closure-readiness$`,'i').test(url.pathname))return url.search?null:'GET';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/closure-risk-reviews$`,'i').test(url.pathname)){
    if(requestedMethod==='POST')return url.search?null:'POST';
    for(const [key,value] of url.searchParams)if(!['afterRevision','limit'].includes(key)||url.searchParams.getAll(key).length!==1||!/^(0|[1-9][0-9]*)$/.test(value))return null;
    const after=Number(url.searchParams.get('afterRevision')??0),limit=Number(url.searchParams.get('limit')??50);
    return Number.isSafeInteger(after)&&limit>=1&&limit<=100?'GET':null;
  }
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/closure-requests$`,'i').test(url.pathname))return url.search?null:'POST';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/closure-requests/${uuid}$`,'i').test(url.pathname))return url.search?null:'PUT';
  const detail = new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}$`, 'i');
  const events = new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/events$`, 'i');
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/capabilities$`,'i').test(url.pathname)){
    for(const [key,value] of url.searchParams)if(!['skip','limit'].includes(key)||url.searchParams.getAll(key).length!==1||!/^(0|[1-9][0-9]*)$/.test(value))return null;
    const skip=Number(url.searchParams.get('skip')??0),limit=Number(url.searchParams.get('limit')??50);
    return skip<=1000000&&limit>=1&&limit<=100?'GET':null;
  }
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/capabilities/${uuid}$`,'i').test(url.pathname))return url.search?null:'PUT';
  const assets=new RegExp(`^/api/organizations/${uuid}/(?:assets|incidents/${uuid}/assets)$`,'i');
  if(assets.test(url.pathname)){
    for(const [key,value] of url.searchParams)if(!['skip','limit'].includes(key)||url.searchParams.getAll(key).length!==1||!/^(0|[1-9][0-9]*)$/.test(value))return null;
    const skip=Number(url.searchParams.get('skip')??0),limit=Number(url.searchParams.get('limit')??50);
    return skip<=1000000&&limit>=1&&limit<=100?'GET':null;
  }
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/assets/(reported|from-inventory)$`,'i').test(url.pathname))return url.search?null:'POST';
  if(new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/(?:assets/${uuid}/link|state)$`,'i').test(url.pathname))return url.search?null:'PUT';
  if (detail.test(url.pathname)) return url.search ? null : requestedMethod === 'PUT' ? 'PUT' : 'GET';
  if (new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/assignment$`,'i').test(url.pathname)) return url.search ? null : 'PUT';
  if (new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/edit-context$`,'i').test(url.pathname)) return url.search ? null : 'GET';
  if (new RegExp(`^/api/organizations/${uuid}/incidents/${uuid}/assignees$`,'i').test(url.pathname)) {
    for(const [key,value] of url.searchParams) if(!['skip','limit'].includes(key)||url.searchParams.getAll(key).length!==1||!/^(0|[1-9][0-9]*)$/.test(value)) return null;
    const skip=Number(url.searchParams.get('skip')??0),limit=Number(url.searchParams.get('limit')??50);
    return skip<=1000000&&limit>=1&&limit<=100?'GET':null;
  }
  if (events.test(url.pathname)) {
    for (const [key,value] of url.searchParams) if (!['afterRevision','limit'].includes(key) || url.searchParams.getAll(key).length !== 1 || !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    const after = Number(url.searchParams.get('afterRevision') ?? 0), limit = Number(url.searchParams.get('limit') ?? 50);
    return Number.isSafeInteger(after) && limit >= 1 && limit <= 100 ? 'GET' : null;
  }
  if (['/api/catalogs/incident-categories', '/api/catalogs/capabilities'].includes(url.pathname)) {
    if (requestedMethod === 'POST') return url.search ? null : 'POST';
    for (const [key,value] of url.searchParams) {
      if (url.searchParams.getAll(key).length!==1) return null;
      if (key==='includeInactive') { if (!['true','false'].includes(value)) return null; }
      else if (!['skip','limit'].includes(key) || !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    }
    const skip = Number(url.searchParams.get('skip') ?? 0), limit = Number(url.searchParams.get('limit') ?? 50);
    return skip <= 1000000 && limit >= 1 && limit <= 100 ? 'GET' : null;
  }
  if (/^\/api\/organizations\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/incidents$/i.test(url.pathname)) {
    for (const [key, value] of url.searchParams) {
      if (!['skip', 'limit'].includes(key) || url.searchParams.getAll(key).length !== 1 || !/^(0|[1-9][0-9]*)$/.test(value)) return null;
    }
    const skip = Number(url.searchParams.get('skip') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 50);
    if (requestedMethod === 'POST' && !url.search) return 'POST';
    return skip <= 1000000 && limit >= 1 && limit <= 100 ? 'GET' : null;
  }
  return url.search ? null : routes.get(url.pathname);
}

// Loopback development gateway; explicit access/catalog/incident allowlist only.
export function createAccessServer({ tls, ca, port = 7443, upstream = 'https://localhost:7113' }) {
  const target = new URL(upstream);
  if (target.protocol !== 'https:' || target.hostname !== 'localhost' || target.username || target.password || target.pathname !== '/' || target.search || target.hash) throw new Error('Upstream must be HTTPS localhost');
  if(Number(target.port || 443) === port) throw new Error('Gateway and API ports must differ');
  const origin = `https://localhost:${port}`;
  return https.createServer(tls, async (req, res) => {
    for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
    if (req.headers.host !== `localhost:${port}`) { res.writeHead(421).end(); return; }
    let url;
    try { url = new URL(req.url, origin); }
    catch { res.writeHead(400).end(); return; }
    const method = resolveRoute(url, req.method);
    if (method) {
      if (req.method !== method) { res.writeHead(405, { Allow: method }).end(); return; }
      const writes = ['POST', 'PUT', 'PATCH'].includes(method);
      if (writes && (req.headers.origin !== origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin'))) { res.writeHead(403).end(); return; }
      const upload = evidenceUpload.test(url.pathname);
      const contentType = req.headers['content-type'];
      if (upload ? !/^multipart\/form-data;\s*boundary=(?:"[A-Za-z0-9_-]{1,70}"|[A-Za-z0-9_-]{1,70})$/i.test(contentType ?? '') :
          writes && url.pathname !== '/api/auth/logout' && contentType?.split(';')[0] !== 'application/json') {
        res.writeHead(415).end();
        return;
      }
      // Published-catalog authoring has the same bounded payloads as private authoring.
      // Route/method authorization above still uses the actual request path.
      const authoringPath = url.pathname.startsWith('/api/platform/playbooks')
        ? url.pathname.replace('/api/platform/playbooks', '/api/organizations/00000000-0000-4000-8000-000000000001/playbooks')
        : url.pathname;
      const isDraftWrite = (method === 'POST' && draftRoot.test(authoringPath)) ||
        (method === 'PUT' && draftWrite.test(authoringPath));
      const inference = method === 'POST' && aiGenerate.test(url.pathname);
      const bodyLimit = inference || aiDecision.test(url.pathname) ? 32768 : upload ? 10 * 1024 * 1024 + 65536 :
        evidenceList.test(url.pathname) || evidenceWrite.test(url.pathname) ? 131072 : isDraftWrite ? 1048576 : ((executionControlCommand.test(url.pathname) || executionControlRequest.test(url.pathname) || executionList.test(url.pathname) || cloneWrite.test(url.pathname) || reviewSubmit.test(authoringPath) || versionWithdraw.test(authoringPath) || versions.test(authoringPath)) ? 32768 : method === 'PUT' ? 49152 :
        method === 'POST' && ['/closure-risk-reviews', '/incidents', '/reported', '/from-inventory']
          .some(suffix => url.pathname.endsWith(suffix)) ? 32768 : 8192);
      let body;
      try {
        const chunks = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > bodyLimit) { res.writeHead(413).end(); return; } chunks.push(chunk); }
        body = Buffer.concat(chunks);
      } catch { if (!res.destroyed) res.writeHead(400).end(); return; }
      const forwarded = { accept: 'application/json' };
      for (const name of ['cookie', 'content-type', 'x-csrf-token']) if (req.headers[name]) forwarded[name] = req.headers[name];
      // The API trusts this header only from loopback; any client-supplied value is replaced by the socket address.
      const clientAddress = req.socket.remoteAddress?.replace(/^::ffff:/, '');
      if (clientAddress) forwarded['x-forwarded-for'] = clientAddress;
      forwarded['content-length'] = body.length;
      const proxy = https.request(new URL(url.pathname + url.search, target), { method, headers: forwarded, ca, rejectUnauthorized: true, timeout: inference ? 100000 : 10000 }, response => {
        res.statusCode = response.statusCode;
        // Preserve authentication/antiforgery cookies exactly, including security flags.
        for (const name of ['set-cookie', 'content-type', 'x-correlation-id', 'retry-after']) if (response.headers[name]) res.setHeader(name, response.headers[name]);
        if (evidenceDownload.test(url.pathname) && response.statusCode === 200) {
          const disposition = response.headers['content-disposition'];
          if (!/^attachment(?:;|$)/i.test(disposition ?? '')) {
            res.writeHead(502).end();
            response.resume();
            return;
          }
          res.setHeader('Content-Disposition', disposition);
          res.setHeader('Content-Security-Policy', 'sandbox');
        }
        response.on('error', () => res.destroy());
        response.pipe(res);
      });
      proxy.on('timeout', () => proxy.destroy());
      proxy.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' }).end('{"error":"service_unavailable"}'); else res.destroy(); });
      req.on('aborted', () => proxy.destroy());
      proxy.end(body);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const asset = url.search ? null : files.get(url.pathname);
    if (!asset) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', asset[1]);
    const body = readFileSync(new URL(asset[0], publicDir));
    res.setHeader('Content-Length', body.length);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pfxPath = process.env.OPENIRP_WEB_TLS_PFX;
  const passphrase = process.env.OPENIRP_WEB_TLS_PASSWORD_FILE ? readFileSync(process.env.OPENIRP_WEB_TLS_PASSWORD_FILE,'utf8').trim() : process.env.OPENIRP_WEB_TLS_PASSWORD;
  const caPath = process.env.OPENIRP_WEB_TLS_CA;
  if (!pfxPath || !passphrase || !caPath) throw new Error('Start with ci/Start-LocalWeb.ps1 to configure the local HTTPS certificate.');
  const port = Number(process.env.OPENIRP_WEB_PORT || 7443);
  const upstream = process.env.OPENIRP_WEB_API_URL || 'https://localhost:7113';
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === Number(new URL(upstream).port || 443)) throw new Error('Invalid web port');
  const server = createAccessServer({ tls: { pfx: readFileSync(pfxPath), passphrase, minVersion: 'TLSv1.2' }, ca: readFileSync(caPath), port, upstream });
  delete process.env.OPENIRP_WEB_TLS_PASSWORD;
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.on('error', () => { console.error('No se pudo iniciar HTTPS. Revisa el certificado y el puerto.'); process.exitCode = 1; });
  server.listen(port, process.env.OPENIRP_WEB_BIND === '0.0.0.0' ? '0.0.0.0' : '127.0.0.1', () => console.log(`OpenIRP Acceso: https://localhost:${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
}

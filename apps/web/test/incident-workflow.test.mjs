import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { workflowTargets,validateReadiness,validateWorkflowEvent } from '../public/incident-workflow-api.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const item=(revision=4,extra={})=>({id:i,organizationId:o,categoryId:id,title:'Synthetic',description:null,status:'REGISTERED',revision,createdAt:'2026-11-02T12:00:00Z',confidentialityImpact:'High',integrityImpact:'None',availabilityImpact:'None',isImpactAssessmentComplete:true,scope:'Single',operationalImpact:'None',isContextAssessmentComplete:true,assessedCriticality:'High',criticalityAssessedAtRevision:4,isCriticalityAssessmentComplete:true,severity:'Critical',maximumSeverityReached:'Critical',severityRuleVersion:'openirp-severity-v1',severityAssessedAtRevision:4,classificationStatus:'Classified',resolution:null,closureReview:null,...extra});
const readiness=(b=item(),extra={})=>({incidentId:i,organizationId:o,incidentRevision:b.revision,incidentStatus:b.status,classificationComplete:true,hasResolution:!!b.resolution,assignedWriterActive:false,administrativeApprovalRequired:true,closureReview:null,closureRequestCurrent:false,canCloseDirectly:false,canRequestClosure:false,canApproveClosure:false,selfApprovalDeclarationRequired:false,blockers:['active_assigned_incident_writer_required','current_closure_risk_acceptance_required'],executions:[],tasks:[],evidence:[],activeUnavailableFiles:0,historicalDependencyApprovals:0,dependencyRevocations:0,activeExecutionId:null,activeExecutionRevision:null,activeSecurityHoldId:null,continuityAuthorized:false,closureContextToken:'qa-closure',riskReview:{contextToken:'qa-risk',latestReview:null,isCurrent:false,acceptanceCurrent:false},requiresHumanReview:true,residualRiskEvaluated:false,fileIntegrityVerified:false,...extra});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incidentWorkflow:async()=>item(),incidentWorkflowEdit:async()=>({incident:item(),canEdit:true,canAssign:true}),incidentReadiness:async(_o,_i,b)=>readiness(b),transitionIncident:async()=>item(5,{status:'UNDER_EVALUATION'}),incident:async()=>item(5,{status:'UNDER_EVALUATION'}),incidentEvents:async()=>({items:[],nextAfterRevision:null})});
function controller(a=mock(),expired=()=>{}){const c=new IncidentController(a,()=>{},expired);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:item()});return c;}
test('workflow whitelists reason, resolution, target and frozen revision with fresh CSRF',async()=>{
 const calls=[];const api=new AccessApi(async(p,opt)=>{calls.push({p,opt});return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:item(5,{status:'UNDER_EVALUATION'})));});await api.transitionIncident(o,i,item(),{targetState:'UnderEvaluation',resolution:'ignored',reason:' Reason ',expectedRevision:99,expectedClosureContext:'forced'});assert.deepEqual(JSON.parse(calls[1].opt.body),{targetState:'UnderEvaluation',resolution:null,reason:'Reason',expectedRevision:4});assert.equal(calls[1].opt.headers['X-CSRF-TOKEN'],'qa');assert.equal(calls[1].opt.method,'PUT');
});
test('workflow offers only legal preclosure transitions including terminal reopening',async()=>{
 let result;const api=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:result)));
 for(const [from,targets] of Object.entries(workflowTargets))for(const target of targets){const states={UnderEvaluation:'UNDER_EVALUATION',InResponse:'IN_RESPONSE',Resolved:'RESOLVED',Discarded:'DISCARDED'};const b=item(4,{status:from,resolution:['CLOSED','RESOLVED'].includes(from)?'Previous resolution':null});result=item(5,{status:states[target],resolution:target==='Resolved'?'New result':null});await api.transitionIncident(o,i,b,{targetState:target,resolution:'New result',reason:'Reason'});}
 for(const target of ['Closed','Registered',0,'Forced'])await assert.rejects(api.transitionIncident(o,i,item(),{targetState:target,reason:'Reason'}));
});
test('resolution is mandatory only for Resolved and invalid receipts block replay',async()=>{
 let value=item(5,{status:'RESOLVED',resolution:'Solved'});const api=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:value)));const b=item(4,{status:'IN_RESPONSE'}),f={targetState:'Resolved',resolution:'Solved',reason:'Reason'};for(const resolution of ['',null,'x'.repeat(4001)])await assert.rejects(api.transitionIncident(o,i,b,{...f,resolution}));await api.transitionIncident(o,i,b,f);
 for(const patch of [{revision:6},{organizationId:other},{status:'CLOSED'},{resolution:'Wrong'},{maximumSeverityReached:'High'}]){value=item(5,{status:'RESOLVED',resolution:'Solved',...patch});await assert.rejects(api.transitionIncident(o,i,b,f));}
});
test('readiness is scoped to exact incident revision, validates risk, counts and truthful guarantees',()=>{
 const b=item();assert.equal(validateReadiness(readiness(b),b).riskReview.acceptanceCurrent,false);
 for(const patch of [{organizationId:other},{incidentId:id},{incidentRevision:5},{incidentStatus:'CLOSED'},{executions:[{status:'IN_PROGRESS',count:-1}]},{fileIntegrityVerified:true},{requiresHumanReview:false},{canCloseDirectly:true},{residualRiskEvaluated:true},{activeExecutionId:id,activeExecutionRevision:null},{riskReview:{contextToken:'qa',latestReview:null,isCurrent:true,acceptanceCurrent:true}}])assert.throws(()=>validateReadiness(readiness(b,patch),b));
});
test('state history retains source, target and resolution and rejects illegal jumps',()=>{
 const event={action:'STATE_CHANGED',status:'RESOLVED',resolution:'Original result',details:{workflow:{from:'IN_RESPONSE',to:'RESOLVED'}}};assert.equal(validateWorkflowEvent(event).resolution,'Original result');for(const details of [{},{workflow:{from:'REGISTERED',to:'RESOLVED'}}])assert.throws(()=>validateWorkflowEvent({...event,details}));assert.throws(()=>validateWorkflowEvent({...event,status:'CLOSED'}));
});
test('workflow conflict keeps original base and latest comparison cannot adopt or resend it',async()=>{
 const a=mock();a.transitionIncident=async()=>{throw{status:409}};const c=controller(a);await c.openWorkflow();await c.beginWorkflow();await c.saveWorkflow({reason:'Reason'});assert.equal(c.state.conflict,true);assert.equal(c.state.editBase.revision,4);a.incidentWorkflow=async()=>item(5);await c.workflowLatest();assert.equal(c.state.latest.revision,5);assert.equal(c.state.editBase.revision,4);await c.saveWorkflow({});assert.equal(c.state.conflict,true);
});
test('uncertain and double submitted transitions never replay or navigate during a write',async()=>{
 for(const status of [undefined,500]){const a=mock();let calls=0;a.transitionIncident=async()=>{calls++;throw{status}};const c=controller(a);await c.openWorkflow();await c.beginWorkflow();await c.saveWorkflow({});await c.saveWorkflow({});assert.equal(calls,1);assert.equal(c.state.uncertain,true);}
 const d=deferred(),a=mock();let calls=0;a.transitionIncident=()=>{calls++;return d.promise};const c=controller(a);await c.openWorkflow();await c.beginWorkflow();const saving=c.saveWorkflow({});await c.saveWorkflow({});await c.list();assert.equal(c.state.phase,'saving-workflow');d.resolve(item(5,{status:'UNDER_EVALUATION'}));await saving;assert.equal(calls,1);
});
test('late workflow reads and writes cannot cross organization generations',async()=>{
 for(const operation of ['open','edit','compare','save']){const a=mock(),d=deferred(),c=controller(a);let work;
  if(operation==='open'){a.incidentWorkflow=()=>d.promise;work=c.openWorkflow();}else{await c.openWorkflow();if(operation==='edit'){a.incidentWorkflowEdit=()=>d.promise;work=c.beginWorkflow();}else{await c.beginWorkflow();if(operation==='compare'){a.incidentWorkflow=()=>d.promise;work=c.workflowLatest();}else{a.transitionIncident=()=>d.promise;work=c.saveWorkflow({});}}}
  c.setOrganization(other);d.resolve(operation==='edit'?{incident:item(),canEdit:true}:item(5));await work;assert.equal(c.state.organization,other);assert.equal(c.state.item,null);assert.equal(c.state.readiness,null);assert.equal(c.state.editBase,null);
 }
});
test('authoritative denial clears private readiness and invalidates pending comparisons',async()=>{
 const a=mock(),c=controller(a);await c.openWorkflow();await c.beginWorkflow();const d=deferred();a.incidentWorkflow=()=>d.promise;const pending=c.workflowLatest();a.transitionIncident=async()=>{throw{status:403}};await c.saveWorkflow({});d.resolve(item());await pending;assert.equal(c.state.item,null);assert.equal(c.state.readiness,null);assert.equal(c.state.latestReadiness,null);assert.equal(c.state.editBase,null);
});
test('current 401 expires while stale 401 cannot expire another organization',async()=>{
 let expired=0;const a=mock(),c=controller(a,()=>expired++),d=deferred();a.incidentWorkflow=()=>d.promise;const p=c.openWorkflow();c.setOrganization(other);d.reject({status:401});await p;assert.equal(expired,0);c.setOrganization(o);c.emit({phase:'detail',item:item()});a.incidentWorkflow=async()=>{throw{status:401}};await c.openWorkflow();assert.equal(expired,1);
});
test('terminal writer can reopen despite ordinary canEdit=false, Viewer cannot obtain an editor',async()=>{
 const a=mock();a.incidentWorkflowEdit=async()=>({incident:item(4,{status:'DISCARDED'}),canEdit:false,canAssign:false});const c=controller(a);await c.openWorkflow();await c.beginWorkflow();assert.equal(c.state.workflowEditing,true);assert.equal(c.state.editBase.status,'DISCARDED');a.incidentWorkflowEdit=async()=>{throw{status:403}};await c.beginWorkflow();assert.equal(c.state.workflowEditing,false);assert.equal(c.state.item,null);
});
test('confirmed transition followed by failed detail query does not replay',async()=>{
 const a=mock();let calls=0;a.transitionIncident=async()=>{calls++;return item(5,{status:'UNDER_EVALUATION'})};a.incident=async()=>{throw{status:503}};const c=controller(a);await c.openWorkflow();await c.beginWorkflow();await c.saveWorkflow({});await c.saveWorkflow({});assert.equal(calls,1);assert.equal(c.state.phase,'error');assert.equal(c.state.editBase,null);
});
test('gateway permits read-only readiness and exact state PUT, no closure decisions or query bypass',()=>{
 const base=`https://localhost/api/organizations/${o}/incidents/${i}`;assert.equal(resolveRoute(new URL(base+'/closure-readiness')),'GET');assert.equal(resolveRoute(new URL(base+'/state'),'PUT'),'PUT');for(const path of ['/closure-readiness?force=true','/state?force=true','/closure-requests/force','/state/force'])assert.ok(!resolveRoute(new URL(base+path),'POST'));
});

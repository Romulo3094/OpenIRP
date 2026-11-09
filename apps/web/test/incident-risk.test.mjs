import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { validateRiskReview,validateRiskSnapshot } from '../public/incident-risk-api.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const item=(revision=4,extra={})=>({id:i,organizationId:o,categoryId:id,title:'Synthetic',description:null,status:'REGISTERED',revision,createdAt:'2026-11-02T12:00:00Z',confidentialityImpact:'High',integrityImpact:'None',availabilityImpact:'None',isImpactAssessmentComplete:true,scope:'Single',operationalImpact:'None',isContextAssessmentComplete:true,assessedCriticality:'High',criticalityAssessedAtRevision:4,isCriticalityAssessmentComplete:true,severity:'Critical',maximumSeverityReached:'Critical',severityRuleVersion:'openirp-severity-v1',severityAssessedAtRevision:4,classificationStatus:'Classified',resolution:null,closureReview:null,...extra});
const readiness=(b=item(),extra={})=>({incidentId:i,organizationId:o,incidentRevision:b.revision,incidentStatus:b.status,classificationComplete:true,hasResolution:!!b.resolution,assignedWriterActive:false,administrativeApprovalRequired:true,closureReview:null,closureRequestCurrent:false,canCloseDirectly:false,canRequestClosure:false,canApproveClosure:false,selfApprovalDeclarationRequired:false,blockers:['active_assigned_incident_writer_required','current_closure_risk_acceptance_required'],executions:[],tasks:[],evidence:[],activeUnavailableFiles:0,historicalDependencyApprovals:0,dependencyRevocations:0,activeExecutionId:null,activeExecutionRevision:null,activeSecurityHoldId:null,continuityAuthorized:false,closureContextToken:'qa-closure',riskReview:{contextToken:'qa-risk',latestReview:null,isCurrent:false,acceptanceCurrent:false},requiresHumanReview:true,residualRiskEvaluated:false,fileIntegrityVerified:false,...extra});

const resolved=(revision=8)=>item(revision,{status:'RESOLVED',resolution:'Verified result'});
const review=(revision=9,extra={})=>({id,incidentId:i,incidentRevision:revision,actorUserId:other,correlationId:id,contextToken:'qa-risk',acceptResidualRisk:true,assessment:'Assessed risk',reason:'Reason',selfReview:true,selfReviewJustification:'Independent controls checked',occurredAt:'2026-11-02T12:00:00Z',...extra});
const snapshot=(revision=8)=>{const b=resolved(revision);return{item:b,readiness:readiness(b)}};
const fields=()=>({acceptResidualRisk:true,assessment:'Assessed risk',reason:'Reason',selfReview:true,selfReviewJustification:'Independent controls checked'});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incidentRiskSnapshot:async()=>snapshot(),incidentRiskHistory:async()=>({items:[],nextAfterRevision:null}),reviewIncidentRisk:async()=>review()});
function controller(a=mock(),expired=()=>{}){const c=new IncidentController(a,()=>{},expired);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:resolved()});return c;}
test('risk review freezes exact closure context and revision, whitelists fields and refreshes CSRF',async()=>{
 const calls=[],b=resolved();const api=new AccessApi(async(p,opt)=>{calls.push({p,opt});return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'csrf'}:review()));});await api.reviewIncidentRisk(o,i,b,readiness(b),{...fields(),expectedIncidentRevision:99,expectedClosureContext:'forced',role:'PlatformAdmin'});assert.deepEqual(JSON.parse(calls[1].opt.body),{...fields(),expectedIncidentRevision:8,expectedClosureContext:'qa-closure'});assert.equal(calls[1].opt.method,'POST');assert.equal(calls[1].opt.headers['X-CSRF-TOKEN'],'csrf');
});
test('decision, declaration and separate justification are explicit, bounded and reject NUL',async()=>{
 let calls=0;const b=resolved(),api=new AccessApi(async()=>{calls++;return new Response('{}')});
 for(const patch of [{acceptResidualRisk:null},{selfReview:null},{assessment:''},{reason:''},{assessment:'x'.repeat(4001)},{reason:'x'.repeat(2001)},{selfReviewJustification:''},{selfReviewJustification:'x'.repeat(2001)},{assessment:'a\0b'},{reason:'a\0b'},{selfReviewJustification:'a\0b'}])await assert.rejects(api.reviewIncidentRisk(o,i,b,readiness(b),{...fields(),...patch}));assert.equal(calls,0);
});
test('independent rejection sends false decisions and null justification without inventing acceptance',async()=>{
 let body;const b=resolved(),api=new AccessApi(async(p,opt)=>{if(p.endsWith('/csrf'))return new Response('{"token":"qa"}');body=JSON.parse(opt.body);return new Response(JSON.stringify(review(9,{acceptResidualRisk:false,selfReview:false,selfReviewJustification:null})));});await api.reviewIncidentRisk(o,i,b,readiness(b),{...fields(),acceptResidualRisk:false,selfReview:false,selfReviewJustification:'hidden old text'});assert.equal(body.acceptResidualRisk,false);assert.equal(body.selfReview,false);assert.equal(body.selfReviewJustification,null);
});
test('risk receipts confirm exact decision, narrative, revision and independent new identity',async()=>{
 const b=resolved();let data=review();const api=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:data)));
 for(const patch of [{incidentRevision:10},{incidentId:id},{acceptResidualRisk:false},{assessment:'Different'},{reason:'Different'},{selfReview:false},{selfReviewJustification:null},{contextToken:null},{correlationId:null},{occurredAt:'invalid'}]){data=review(9,patch);await assert.rejects(api.reviewIncidentRisk(o,i,b,readiness(b),fields()));}
});
test('history pages validate incident, strict revision order, identity and cursor without omission',async()=>{
 let data=Array.from({length:50},(_,n)=>review(n+1,{id:`bbbbbbbb-bbbb-bbbb-bbbb-${String(n).padStart(12,'0')}`}));const api=new AccessApi(async()=>new Response(JSON.stringify(data)));const p=await api.incidentRiskHistory(o,i,0,80);assert.equal(p.nextAfterRevision,50);data=[];assert.equal((await api.incidentRiskHistory(o,i,50,80)).nextAfterRevision,null);
 for(const rows of [[review(10),review(9)],[review(9),review(10)],[review(9,{incidentId:id})],[review(9,{selfReview:false,selfReviewJustification:'wrong'})],[review(81)]]){data=rows;await assert.rejects(api.incidentRiskHistory(o,i,0,80));}
});
test('current acceptance, rejection, superseded history and context mismatch stay distinct',()=>{
 const b=resolved(9),current=review();for(const accept of [true,false]){const r=readiness(b,{riskReview:{contextToken:'qa-risk',latestReview:{...current,acceptResidualRisk:accept},isCurrent:true,acceptanceCurrent:accept},residualRiskEvaluated:true});assert.equal(validateRiskSnapshot(b,r).readiness.riskReview.acceptanceCurrent,accept);}
 const stale=readiness(b,{riskReview:{contextToken:'new-risk-context',latestReview:current,isCurrent:false,acceptanceCurrent:false}});assert.equal(validateRiskSnapshot(b,stale).readiness.riskReview.isCurrent,false);assert.throws(()=>validateRiskSnapshot(b,{...stale,riskReview:{...stale.riskReview,isCurrent:true,acceptanceCurrent:true},residualRiskEvaluated:true}));
});
test('same-revision context conflict preserves original context during comparison and blocks replay',async()=>{
 const a=mock(),c=controller(a);await c.openRisk();await c.beginRisk();a.reviewIncidentRisk=async()=>{throw{status:409}};await c.saveRisk(fields());a.incidentRiskSnapshot=async()=>{const s=snapshot();s.readiness.closureContextToken='changed-without-incident-revision';return s};await c.riskLatest();assert.equal(c.state.editBase.revision,8);assert.equal(c.state.latest.revision,8);assert.equal(c.state.riskBaseReadiness.closureContextToken,'qa-closure');assert.equal(c.state.latestReadiness.closureContextToken,'changed-without-incident-revision');assert.equal(c.state.conflict,true);await c.saveRisk(fields());assert.equal(c.state.conflict,true);
});
test('uncertain reviews cannot replay and double submit/navigation creates one write',async()=>{
 for(const status of [undefined,500]){const a=mock();let calls=0;a.reviewIncidentRisk=async()=>{calls++;throw{status}};const c=controller(a);await c.openRisk();await c.beginRisk();await c.saveRisk(fields());await c.saveRisk(fields());assert.equal(calls,1);assert.equal(c.state.uncertain,true);}
 const a=mock(),d=deferred();let calls=0;a.reviewIncidentRisk=()=>{calls++;return d.promise};const c=controller(a);await c.openRisk();await c.beginRisk();const p=c.saveRisk(fields());await c.saveRisk(fields());await c.list();assert.equal(c.state.phase,'saving-risk');d.resolve(review());await p;assert.equal(calls,1);
});
test('late risk reads, edit context, comparisons and writes cannot cross tenant generations',async()=>{
 for(const operation of ['open','edit','compare','save']){const a=mock(),d=deferred(),c=controller(a);let p;if(operation==='open'){a.incidentRiskSnapshot=()=>d.promise;p=c.openRisk();}else{await c.openRisk();if(operation==='edit'){a.incidentRiskSnapshot=()=>d.promise;p=c.beginRisk();}else{await c.beginRisk();if(operation==='compare'){a.incidentRiskSnapshot=()=>d.promise;p=c.riskLatest();}else{a.reviewIncidentRisk=()=>d.promise;p=c.saveRisk(fields());}}}c.setOrganization(other);d.resolve(operation==='save'?review():snapshot());await p;assert.equal(c.state.item,null);assert.equal(c.state.riskBaseReadiness,null);assert.deepEqual(c.state.riskHistory,[]);assert.equal(c.state.organization,other);}
});
test('history replies and pagination failures are generation scoped; authoritative denial clears everything',async()=>{
 const a=mock(),c=controller(a);await c.openRisk();const d=deferred();a.incidentRiskHistory=()=>d.promise;c.emit({riskNext:9,riskHistory:[review()]});const p=c.loadRiskHistory();c.setOrganization(other);d.resolve({items:[review(10)],nextAfterRevision:null});await p;assert.deepEqual(c.state.riskHistory,[]);
 c.setOrganization(o);c.emit({phase:'detail',item:resolved()});a.incidentRiskHistory=async()=>{throw{status:403}};await c.openRisk();assert.equal(c.state.phase,'error');assert.equal(c.state.item,null);assert.equal(c.state.readiness,null);
});
test('permission loss clears frozen context and pending comparison; stale401 cannot expire a newer tenant',async()=>{
 const a=mock(),c=controller(a);await c.openRisk();await c.beginRisk();const d=deferred();a.incidentRiskSnapshot=()=>d.promise;const p=c.riskLatest();a.reviewIncidentRisk=async()=>{throw{status:403}};await c.saveRisk(fields());d.resolve(snapshot());await p;assert.equal(c.state.editBase,null);assert.equal(c.state.latestReadiness,null);assert.equal(c.state.riskBaseReadiness,null);
 let expired=0;const b=mock(),e=deferred(),v=controller(b,()=>expired++);b.incidentRiskSnapshot=()=>e.promise;const q=v.openRisk();v.setOrganization(other);e.reject({status:401});await q;assert.equal(expired,0);v.setOrganization(o);v.emit({phase:'detail',item:resolved()});b.incidentRiskSnapshot=async()=>{throw{status:401}};await v.openRisk();assert.equal(expired,1);
});
test('only resolved classified incidents open an editor; server remains role authority',async()=>{
 for(const patch of [{status:'IN_RESPONSE',resolution:null},{status:'CLOSED'},{classificationStatus:'Pending',severity:null}]){const a=mock();a.incidentRiskSnapshot=async()=>{const b={...resolved(),...patch};return{item:b,readiness:readiness(b,{classificationComplete:patch.severity!==null})}};const c=controller(a);await c.openRisk();await c.beginRisk();assert.equal(c.state.riskEditing,false);assert.equal(c.state.editBase,null);}
 const a=mock(),c=controller(a);await c.openRisk();a.incidentRiskSnapshot=async()=>{throw{status:403}};await c.beginRisk();assert.equal(c.state.item,null);
});
test('confirmed review followed by failed refresh never reopens or replays the submitted form',async()=>{
 const a=mock(),c=controller(a);let calls=0;await c.openRisk();await c.beginRisk();a.reviewIncidentRisk=async()=>{calls++;return review()};a.incidentRiskSnapshot=async()=>{throw{status:503}};await c.saveRisk(fields());await c.saveRisk(fields());assert.equal(calls,1);assert.equal(c.state.phase,'error');assert.equal(c.state.editBase,null);assert.equal(c.state.riskEditing,false);
});
test('explicit400 preserves edit context and allows corrected declaration without automatic retry',async()=>{
 const a=mock(),c=controller(a);let calls=0;a.reviewIncidentRisk=async()=>{calls++;throw{status:400}};await c.openRisk();await c.beginRisk();await c.saveRisk(fields());assert.equal(c.state.uncertain,false);assert.equal(c.state.riskBaseReadiness.closureContextToken,'qa-closure');assert.equal(c.state.editBase.revision,8);assert.equal(calls,1);
});
test('gateway exposes only exact risk POST and bounded unambiguous GET pagination, no closure decisions',()=>{
 const base=`https://localhost/api/organizations/${o}/incidents/${i}/closure-risk-reviews`;assert.equal(resolveRoute(new URL(base),'POST'),'POST');assert.equal(resolveRoute(new URL(base+'?afterRevision=9&limit=50')),'GET');for(const suffix of ['?limit=0','?limit=51&limit=50','?afterRevision=-1','?afterRevision=9007199254740992','?force=true','/force'])assert.ok(!resolveRoute(new URL(base+suffix)));assert.ok(!resolveRoute(new URL(base+'?afterRevision=0'),'POST'));assert.ok(!resolveRoute(new URL(base.replace('closure-risk-reviews','closure-requests/force')),'POST'));
});

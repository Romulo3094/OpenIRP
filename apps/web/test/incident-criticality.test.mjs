import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { criticalityText } from '../public/incident-criticality-api.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const item=(revision=1,extra={})=>({id:i,organizationId:o,categoryId:id,title:'Synthetic incident',description:null,status:'REGISTERED',revision,severity:null,createdAt:'2026-10-31T12:00:00Z',assessedCriticality:null,criticalityAssessedAtRevision:null,isCriticalityAssessmentComplete:false,...extra});
const fields={assessedCriticality:'High',reevaluationJustification:null,reason:'Criticality checked'};
const result=(revision=2,value='High')=>item(revision,{assessedCriticality:value,criticalityAssessedAtRevision:revision,isCriticalityAssessmentComplete:value!==null});
const event=(extra={})=>({id,incidentId:i,revision:2,action:'CRITICALITY_ASSESSED',reason:'Criticality checked',occurredAt:'2026-10-31T12:00:00Z',assessedCriticality:'High',criticalityAssessedAtRevision:2,details:{criticalityAssessment:{value:'High',assessmentRevision:2,previousAssessmentValue:null,previousAssessmentRevision:null,source:'IncidentAssetReports',assetCount:1,unknownReportedCriticalityCount:0,highestReportedCriticality:'High',assetContextRevision:1,sourceDigestVersion:1,sourceDigestSha256:'A'.repeat(64),reevaluationJustification:null}},...extra});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incidentCriticality:async()=>item(),incidentCriticalityEdit:async()=>({incident:item(),canEdit:true}),assessIncidentCriticality:async()=>result(),incident:async()=>result(),incidentEvents:async()=>({items:[],nextAfterRevision:null})});
function controller(a=mock(),expire=()=>{}){const c=new IncidentController(a,()=>{},expire);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:item()});return c;}
test('criticality body separates reason and justification, freezes revision and refreshes CSRF',async()=>{
 const calls=[];let data=result(2,'Low');const a=new AccessApi(async(p,opt)=>{calls.push({p,opt});return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:data));});
 await a.assessIncidentCriticality(o,i,1,{assessedCriticality:'Low',reevaluationJustification:'  Verified reduction  ',reason:'  Human review  ',expectedRevision:99,severity:'Low',organizationId:other});assert.deepEqual(JSON.parse(calls[1].opt.body),{assessedCriticality:'Low',reevaluationJustification:'Verified reduction',reason:'Human review',expectedRevision:1});assert.equal(calls[1].opt.headers['X-CSRF-TOKEN'],'qa');
 const n=calls.length;for(const f of [{...fields,assessedCriticality:undefined},{...fields,assessedCriticality:'None'},{...fields,reason:''},{...fields,reevaluationJustification:'x'.repeat(2001)}])await assert.rejects(a.assessIncidentCriticality(o,i,1,f));assert.equal(calls.length,n);
});
test('criticality distinguishes never evaluated, explicit unknown and NotApplicable',async()=>{
 let data=item();const a=new AccessApi(async()=>new Response(JSON.stringify(data)));assert.equal(criticalityText(await a.incidentCriticality(o,i)),'Sin evaluación vigente');
 data=result(3,null);assert.equal(criticalityText(await a.incidentCriticality(o,i)),'Desconocida registrada');data=result(4,'NotApplicable');assert.equal(criticalityText(await a.incidentCriticality(o,i)),'No aplica');
 for(const bad of [item(1,{assessedCriticality:'Low'}),result(2,'None'),{...result(),assessedCriticality:undefined},item(2,{criticalityAssessedAtRevision:3}),item(2,{isCriticalityAssessmentComplete:true}),result(2,'Low')]){if(bad.assessedCriticality==='Low'&&bad.criticalityAssessedAtRevision===2)bad.isCriticalityAssessmentComplete=false;data=bad;await assert.rejects(a.incidentCriticality(o,i));}
});
test('criticality success must confirm scope, revision, value and assessment revision',async()=>{
 let data=result();const a=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:data)));
 for(const bad of [result(3),{...result(),organizationId:other},{...result(),id},result(2,'Low'),{...result(),criticalityAssessedAtRevision:null}]){data=bad;await assert.rejects(a.assessIncidentCriticality(o,i,1,fields));}
});
test('explicit reset and same-value reassessment are permitted without erasing previous decisions',async()=>{
 const a=new AccessApi();let body;a.incidentCommand=async(p,m,b)=>{body=b;return result(b.expectedRevision+1,b.assessedCriticality);};await a.assessIncidentCriticality(o,i,3,{...fields,assessedCriticality:null});assert.equal(body.assessedCriticality,null);await a.assessIncidentCriticality(o,i,4,fields);assert.equal(body.expectedRevision,4);
});
test('criticality history validates source and keeps historical high through unknown reset',async()=>{
 let e=event();const a=new AccessApi(async()=>new Response(JSON.stringify({items:[e],nextAfterRevision:null})));await a.incidentEvents(o,i);
 e=event({revision:4,assessedCriticality:null,criticalityAssessedAtRevision:4,details:{criticalityAssessment:{...event().details.criticalityAssessment,value:null,assessmentRevision:4,previousAssessmentValue:'High',previousAssessmentRevision:2}}});assert.equal((await a.incidentEvents(o,i)).items[0].details.criticalityAssessment.previousAssessmentValue,'High');
 for(const d of [{...e.details.criticalityAssessment,source:'InventoryCurrent'},{...e.details.criticalityAssessment,sourceDigestSha256:'invalid'},{...e.details.criticalityAssessment,unknownReportedCriticalityCount:2},{...e.details.criticalityAssessment,previousAssessmentRevision:4},{...e.details.criticalityAssessment,value:'Low'}]){e={...e,details:{criticalityAssessment:d}};await assert.rejects(a.incidentEvents(o,i));}
});
test('criticality editing refreshes authorization and terminal incidents have no form',async()=>{
 const a=mock(),c=controller(a);await c.openCriticality();a.incidentCriticalityEdit=async()=>({incident:result(8),canEdit:true});await c.beginCriticality();assert.equal(c.state.editBase.revision,8);a.incidentCriticalityEdit=async()=>({incident:item(9,{status:'CLOSED'}),canEdit:false});await c.beginCriticality();assert.equal(c.state.criticalityEditing,false);assert.equal(c.state.editBase,null);
});
test('criticality conflict and asset invalidation retain original base until explicit refresh',async()=>{
 const a=mock(),c=controller(a);let writes=0;a.assessIncidentCriticality=async()=>{writes++;throw{status:409};};await c.openCriticality();await c.beginCriticality();await c.saveCriticality(fields);a.incidentCriticality=async()=>item(5);await c.criticalityLatest();assert.equal(c.state.latest.criticalityAssessedAtRevision,null);assert.equal(c.state.editBase.revision,1);await c.saveCriticality(fields);assert.equal(writes,1);
});
test('server400 can require historical reduction justification even when current assessment is null',async()=>{
 const a=mock(),c=controller(a),requests=[];a.assessIncidentCriticality=async(o,i,r,f)=>{requests.push(f);if(!f.reevaluationJustification)throw{status:400};return result(2,'Low');};await c.openCriticality();await c.beginCriticality();await c.saveCriticality({...fields,assessedCriticality:'Low'});assert.equal(c.state.errorStatus,400);assert.equal(c.state.uncertain,false);await c.saveCriticality({...fields,assessedCriticality:'Low',reevaluationJustification:'Verified alternate function'});assert.equal(requests.length,2);assert.equal(c.state.phase,'criticality');
});
test('uncertain criticality results block replay while concurrent saves yield one write',async()=>{
 for(const e of [new Error('timeout'),{status:500},{status:502}]){const a=mock(),c=controller(a);let writes=0;a.assessIncidentCriticality=async()=>{writes++;throw e;};await c.openCriticality();await c.beginCriticality();await c.saveCriticality(fields);await c.saveCriticality(fields);assert.equal(writes,1);assert.equal(c.state.uncertain,true);}
 const a=mock(),pending=deferred(),c=controller(a);let writes=0;a.assessIncidentCriticality=()=>{writes++;return pending.promise;};await c.openCriticality();await c.beginCriticality();const work=c.saveCriticality(fields);await c.saveCriticality(fields);await c.openCriticality();await c.open(i);pending.resolve(result());await work;assert.equal(writes,1);
});
test('tenant changes invalidate pending criticality reads, contexts, comparisons and writes',async()=>{
 for(const kind of ['read','context','comparison','write']){const a=mock(),pending=deferred(),c=controller(a);let work;if(kind==='read'){a.incidentCriticality=()=>pending.promise;work=c.openCriticality();}else{await c.openCriticality();if(kind==='context'){a.incidentCriticalityEdit=()=>pending.promise;work=c.beginCriticality();}else{await c.beginCriticality();if(kind==='comparison'){a.incidentCriticality=()=>pending.promise;work=c.criticalityLatest();}else{a.assessIncidentCriticality=()=>pending.promise;work=c.saveCriticality(fields);}}}await new Promise(resolve=>setImmediate(resolve));c.setOrganization(other);pending.resolve(kind==='context'?{incident:item(),canEdit:true}:result());await work;assert.equal(c.state.item,null);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.equal(c.state.criticalityEditing,false);}
});
test('criticality denial clears private snapshots and pending comparison loses authority',async()=>{
 const a=mock(),pending=deferred(),c=controller(a);await c.openCriticality();await c.beginCriticality();a.incidentCriticality=()=>pending.promise;const work=c.criticalityLatest();a.assessIncidentCriticality=async()=>{throw{status:403};};await c.saveCriticality(fields);pending.resolve(result(5));await work;assert.equal(c.state.phase,'error');assert.equal(c.state.item,null);assert.equal(c.state.latest,null);assert.equal(c.state.criticalityEditing,false);
});
test('criticality confirmed write never replays when follow-up detail fails',async()=>{
 const a=mock(),c=controller(a);await c.openCriticality();await c.beginCriticality();let writes=0;a.assessIncidentCriticality=async()=>{writes++;return result();};a.incident=async()=>{throw{status:503};};await c.saveCriticality(fields);await c.saveCriticality(fields);assert.equal(writes,1);assert.equal(c.state.phase,'criticality');assert.equal(c.state.editBase,null);
});
test('criticality gateway permits only exact PUT without bypass parameters',()=>{const root=`https://localhost:7443/api/organizations/${o}/incidents/${i}/criticality`;assert.equal(resolveRoute(new URL(root),'PUT'),'PUT');for(const path of [root+'?force=true',root+'?expectedRevision=1',root+'/history',root+'/extra'])assert.ok(!resolveRoute(new URL(path),'PUT'));});

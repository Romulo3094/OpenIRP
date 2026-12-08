import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { severityText,currentInputs } from '../public/incident-severity-api.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const item=(revision=4,extra={})=>({id:i,organizationId:o,categoryId:id,title:'Synthetic incident',description:null,status:'REGISTERED',revision,createdAt:'2026-10-31T12:00:00Z',confidentialityImpact:'High',integrityImpact:'None',availabilityImpact:'None',isImpactAssessmentComplete:true,scope:'Single',operationalImpact:'None',isContextAssessmentComplete:true,assessedCriticality:'High',criticalityAssessedAtRevision:Math.min(revision,4),isCriticalityAssessmentComplete:true,severity:'Critical',maximumSeverityReached:'Critical',severityRuleVersion:'openirp-severity-v1',severityAssessedAtRevision:revision,classificationStatus:'Classified',...extra});
const pending=(revision=4)=>item(revision,{scope:null,isContextAssessmentComplete:false,severity:null,classificationStatus:'Pending'});
const legacy=()=>item(4,{severity:null,maximumSeverityReached:null,severityRuleVersion:null,severityAssessedAtRevision:null,classificationStatus:'NotEvaluated'});
const event=(extra={})=>({id,incidentId:i,revision:4,action:'SEVERITY_ASSESSED',reason:'Review',occurredAt:'2026-10-31T12:00:00Z',severity:'Critical',maximumSeverityReached:'Critical',severityRuleVersion:'openirp-severity-v1',severityAssessedAtRevision:4,details:{classification:{inputs:{confidentiality:'High',integrity:'None',availability:'None',criticality:'High',scope:'Single',operationalImpact:'None'},criticalityAssessedAtRevision:4,ruleVersion:'openirp-severity-v1',classificationStatus:'Classified',matchedRule:'R1_CRITICAL',severity:'Critical',previousMaximum:null,maximumSeverityReached:'Critical',assessedAtRevision:4}},...extra});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incidentSeverity:async()=>item(),incidentSeverityEdit:async()=>({incident:item(),canEdit:true}),assessIncidentSeverity:async()=>item(5),incident:async()=>item(5),incidentEvents:async()=>({items:[],nextAfterRevision:null})});
function controller(a=mock(),expire=()=>{}){const c=new IncidentController(a,()=>{},expire);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:item()});return c;}
test('severity sends only reason and frozen revision, ignoring supplied level or rule',async()=>{
 const calls=[];const a=new AccessApi(async(p,opt)=>{calls.push({p,opt});return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:item(5)));});await a.assessIncidentSeverity(o,i,item(),{reason:'  Recheck  ',severity:'Low',maximumSeverityReached:'Low',severityRuleVersion:'forced',expectedRevision:99});assert.deepEqual(JSON.parse(calls[1].opt.body),{reason:'Recheck',expectedRevision:4});assert.equal(calls[1].opt.headers['X-CSRF-TOKEN'],'qa');assert.equal(calls[1].opt.method,'PUT');const n=calls.length;await assert.rejects(a.assessIncidentSeverity(o,i,item(),{reason:''}));assert.equal(calls.length,n);
});
test('severity distinguishes first calculation, pending with maximum and classified snapshots',async()=>{
 let data=legacy();const a=new AccessApi(async()=>new Response(JSON.stringify(data)));assert.equal(severityText(await a.incidentSeverity(o,i)),'Sin evaluar');data=pending();assert.equal(severityText(await a.incidentSeverity(o,i)),'Pendiente');assert.equal(currentInputs(data).find(([k])=>k==='Alcance')[1],'Desconocido');data=item();assert.equal(severityText(await a.incidentSeverity(o,i)),'Crítica');
 for(const bad of [item(4,{classificationStatus:'Pending'}),item(4,{maximumSeverityReached:'High'}),legacyWithMax(),item(4,{severityAssessedAtRevision:5}),item(4,{organizationId:other}),item(4,{scope:null,isContextAssessmentComplete:false})]){data=bad;await assert.rejects(a.incidentSeverity(o,i));}
 function legacyWithMax(){return{...legacy(),maximumSeverityReached:'Critical'};}
});
test('severity receipts reject lowered maximum, wrong scope/revision and absent calculation',async()=>{
 let data=item(5);const a=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:data)));
 for(const bad of [item(6),item(5,{organizationId:other}),item(5,{id}),item(5,{severity:'Low',maximumSeverityReached:'Low'}),item(5,{severityAssessedAtRevision:4})]){data=bad;await assert.rejects(a.assessIncidentSeverity(o,i,item(),{reason:'Review'}));}
 data=pending(5);const result=await a.assessIncidentSeverity(o,i,item(),{reason:'Incomplete inputs reviewed'});assert.equal(result.severity,null);assert.equal(result.maximumSeverityReached,'Critical');
});
test('legacy first calculation is explicit and starts maximum at first result',async()=>{
 const a=new AccessApi();let command;a.incidentCommand=async(p,m,b)=>{command=b;return item(5);};const result=await a.assessIncidentSeverity(o,i,legacy(),{reason:'First explicit calculation'});assert.equal(command.expectedRevision,4);assert.equal(result.severityRuleVersion,'openirp-severity-v1');assert.equal(result.maximumSeverityReached,'Critical');
});
test('classification history retains original inputs and refuses overwritten maximum or revision',async()=>{
 let e=event();const a=new AccessApi(async()=>new Response(JSON.stringify({items:[e],nextAfterRevision:null})));assert.equal((await a.incidentEvents(o,i)).items[0].details.classification.matchedRule,'R1_CRITICAL');
 for(const c of [{...event().details.classification,maximumSeverityReached:'High'},{...event().details.classification,assessedAtRevision:5},{...event().details.classification,inputs:{}},{...event().details.classification,previousMaximum:'invalid'}]){e={...event(),details:{classification:c}};await assert.rejects(a.incidentEvents(o,i));}
 e={...event(),details:{}};await assert.rejects(a.incidentEvents(o,i));e={...event(),action:'REGISTERED',details:{}};await a.incidentEvents(o,i);
});
test('unknown rule version remains readable while its editor stays disabled',async()=>{
 const a=mock(),c=controller(a);a.incidentSeverity=async()=>item(4,{severityRuleVersion:'future-rule'});a.incidentSeverityEdit=async()=>({incident:item(4,{severityRuleVersion:'future-rule'}),canEdit:true});await c.openSeverity();await c.beginSeverity();assert.equal(c.state.severityEditing,false);assert.equal(c.state.item.severityRuleVersion,'future-rule');
});
test('severity conflict preserves base and comparison never replays or adopts revisions',async()=>{
 const a=mock(),c=controller(a);let writes=0;a.assessIncidentSeverity=async(o,i,base)=>{writes++;assert.equal(base.revision,4);throw{status:409};};await c.openSeverity();await c.beginSeverity();await c.saveSeverity({reason:'Review'});a.incidentSeverity=async()=>pending(8);await c.severityLatest();assert.equal(c.state.latest.revision,8);assert.equal(c.state.editBase.revision,4);await c.saveSeverity({reason:'Review'});assert.equal(writes,1);
});
test('uncertain severity outcomes block replay and double submit creates one calculation',async()=>{
 for(const e of [new Error('timeout'),{status:500},{status:502}]){const a=mock(),c=controller(a);let writes=0;a.assessIncidentSeverity=async()=>{writes++;throw e;};await c.openSeverity();await c.beginSeverity();await c.saveSeverity({reason:'Review'});await c.saveSeverity({reason:'Review'});assert.equal(writes,1);assert.equal(c.state.uncertain,true);}
 const a=mock(),p=deferred(),c=controller(a);let writes=0;a.assessIncidentSeverity=()=>{writes++;return p.promise;};await c.openSeverity();await c.beginSeverity();const work=c.saveSeverity({reason:'Review'});await c.saveSeverity({reason:'Review'});await c.open(i);p.resolve(item(5));await work;assert.equal(writes,1);assert.equal(c.state.phase,'severity');
});
test('severity responses cannot cross tenant/navigation generations',async()=>{
 for(const kind of ['read','context','comparison','write']){const a=mock(),p=deferred(),c=controller(a);let work;if(kind==='read'){a.incidentSeverity=()=>p.promise;work=c.openSeverity();}else{await c.openSeverity();if(kind==='context'){a.incidentSeverityEdit=()=>p.promise;work=c.beginSeverity();}else{await c.beginSeverity();if(kind==='comparison'){a.incidentSeverity=()=>p.promise;work=c.severityLatest();}else{a.assessIncidentSeverity=()=>p.promise;work=c.saveSeverity({reason:'Review'});}}}await new Promise(resolve=>setImmediate(resolve));c.setOrganization(other);p.resolve(kind==='context'?{incident:item(),canEdit:true}:item(5));await work;assert.equal(c.state.item,null);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.equal(c.state.severityEditing,false);}
});
test('severity denial clears private snapshots and invalidates pending comparison',async()=>{
 const a=mock(),p=deferred(),c=controller(a);await c.openSeverity();await c.beginSeverity();a.incidentSeverity=()=>p.promise;const work=c.severityLatest();a.assessIncidentSeverity=async()=>{throw{status:403};};await c.saveSeverity({reason:'Review'});p.resolve(item(5));await work;assert.equal(c.state.phase,'error');assert.equal(c.state.item,null);assert.equal(c.state.latest,null);assert.equal(c.state.severityEditing,false);
});
test('terminal read-only context and confirmed calculation followed by failed GET never replay',async()=>{
 const a=mock(),c=controller(a);await c.openSeverity();a.incidentSeverityEdit=async()=>({incident:item(4,{status:'CLOSED'}),canEdit:false});await c.beginSeverity();assert.equal(c.state.severityEditing,false);a.incidentSeverityEdit=async()=>({incident:item(),canEdit:true});await c.beginSeverity();let writes=0;a.assessIncidentSeverity=async()=>{writes++;return item(5);};a.incident=async()=>{throw{status:503};};await c.saveSeverity({reason:'Review'});await c.saveSeverity({reason:'Review'});assert.equal(writes,1);assert.equal(c.state.phase,'severity');
});
test('severity gateway permits only exact PUT without manual-level bypass query',()=>{const root=`https://localhost:7443/api/organizations/${o}/incidents/${i}/severity`;assert.equal(resolveRoute(new URL(root),'PUT'),'PUT');for(const path of [root+'?severity=Low',root+'?force=true',root+'/history',root+'/extra'])assert.ok(!resolveRoute(new URL(path),'PUT'));});

import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const item=(revision=1,extra={})=>({id:i,organizationId:o,categoryId:id,title:'Synthetic incident',description:null,status:'REGISTERED',revision,severity:null,createdAt:'2026-10-31T12:00:00Z',scope:null,operationalImpact:null,isContextAssessmentComplete:false,...extra});
const fields={scope:null,operationalImpact:'None',reason:'Operation verified; scope still unknown'};
const result=(revision=2,extra={})=>item(revision,{scope:null,operationalImpact:'None',...extra});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incidentContext:async()=>item(),incidentContextEdit:async()=>({incident:item(),canEdit:true}),assessIncidentContext:async()=>result(),incident:async()=>result(),incidentEvents:async()=>({items:[],nextAfterRevision:null})});
function controller(a=mock(),expire=()=>{}){const c=new IncidentController(a,()=>{},expire);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:item()});return c;}
test('context sends explicit unknown scope and None operation with frozen revision and CSRF',async()=>{
 const calls=[];const a=new AccessApi(async(p,opt)=>{calls.push({p,opt});return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:result()));});
 await a.assessIncidentContext(o,i,1,{...fields,expectedRevision:99,organizationId:other,severity:'Low',status:'CLOSED'});
 assert.equal(calls[1].opt.method,'PUT');assert.equal(calls[1].opt.headers['X-CSRF-TOKEN'],'qa');assert.deepEqual(JSON.parse(calls[1].opt.body),{...fields,expectedRevision:1});assert.ok(calls[1].p.endsWith('/context'));
 const n=calls.length;for(const f of [{...fields,scope:undefined},{...fields,scope:'None'},{...fields,operationalImpact:'Single'},{...fields,reason:''},{...fields,reason:'x'.repeat(2001)}])await assert.rejects(a.assessIncidentContext(o,i,1,f));assert.equal(calls.length,n);
});
test('context validates field-specific enums and complete flag across every legal combination',async()=>{
 let data=item();const a=new AccessApi(async()=>new Response(JSON.stringify(data)));await a.incidentContext(o,i);
 for(const scope of ['Single','Multiple','OrganizationWide'])for(const operationalImpact of ['None','Degraded','MajorInterruption','CriticalInterruption']){data=item(2,{scope,operationalImpact,isContextAssessmentComplete:true});await a.incidentContext(o,i);}
 for(const bad of [item(1,{scope:undefined}),item(1,{scope:0}),item(1,{scope:'None'}),item(1,{operationalImpact:'Single'}),item(1,{isContextAssessmentComplete:true}),item(1,{scope:'Single',operationalImpact:'None'}),item(1,{organizationId:other})]){data=bad;await assert.rejects(a.incidentContext(o,i));}
});
test('context receipts must confirm own incident, exact next revision and both values',async()=>{
 let data=result();const a=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:data)));
 for(const bad of [result(3),result(2,{id}),result(2,{organizationId:other}),result(2,{scope:'Multiple'}),result(2,{operationalImpact:null}),result(2,{isContextAssessmentComplete:true})]){data=bad;await assert.rejects(a.assessIncidentContext(o,i,1,fields));}
});
test('complete context can explicitly return both values to unknown and history keeps None',async()=>{
 const a=new AccessApi();let body;a.incidentCommand=async(p,m,b)=>{body=b;return item(5);};const unknown={scope:null,operationalImpact:null,reason:'New evidence required'};await a.assessIncidentContext(o,i,4,unknown);assert.deepEqual(body,{...unknown,expectedRevision:4});
 let event={id,incidentId:i,revision:3,action:'CONTEXT_ASSESSED',reason:'Human observation',occurredAt:'2026-10-31T12:00:00Z',scope:null,operationalImpact:'None'};a.fetcher=async()=>new Response(JSON.stringify({items:[event],nextAfterRevision:null}));assert.equal((await a.incidentEvents(o,i)).items[0].operationalImpact,'None');event={...event,scope:undefined};await assert.rejects(a.incidentEvents(o,i));
});
test('context edit rechecks authorization and terminal incidents remain read-only',async()=>{
 const a=mock(),c=controller(a);await c.openContext();a.incidentContextEdit=async()=>({incident:item(8),canEdit:true});await c.beginContext();assert.equal(c.state.editBase.revision,8);
 a.incidentContextEdit=async()=>({incident:item(9,{status:'CLOSED'}),canEdit:false});await c.beginContext();assert.equal(c.state.contextEditing,false);assert.equal(c.state.editBase,null);
});
test('context conflict preserves base while comparison cannot adopt revision or repeat write',async()=>{
 const a=mock(),c=controller(a);let writes=0;a.assessIncidentContext=async(o,i,r)=>{writes++;assert.equal(r,1);throw{status:409};};await c.openContext();await c.beginContext();await c.saveContext(fields);assert.equal(c.state.conflict,true);a.incidentContext=async()=>result(5);await c.contextLatest();assert.equal(c.state.latest.revision,5);assert.equal(c.state.editBase.revision,1);await c.saveContext(fields);assert.equal(writes,1);
});
test('uncertain context outcome blocks replay and explicit400 remains recoverable',async()=>{
 for(const e of [new Error('network'),{status:500},{status:502},{status:400}]){const a=mock(),c=controller(a);let writes=0;a.assessIncidentContext=async()=>{writes++;throw e;};await c.openContext();await c.beginContext();await c.saveContext(fields);await c.saveContext(fields);assert.equal(c.state.uncertain,e.status!==400);assert.equal(writes,e.status===400?2:1);}
});
test('context double submit and navigation during save cannot create another evaluation',async()=>{
 const a=mock(),pending=deferred(),c=controller(a);let writes=0;a.assessIncidentContext=()=>{writes++;return pending.promise;};await c.openContext();await c.beginContext();const work=c.saveContext(fields);await c.saveContext(fields);await c.openContext();await c.open(i);pending.resolve(result());await work;assert.equal(writes,1);assert.equal(c.state.phase,'context');assert.match(c.state.savedMessage,/contexto operativo guardada/);
});
test('scope switch invalidates context detail, authorization, comparison and write responses',async()=>{
 for(const kind of ['detail','authorization','comparison','write']){const a=mock(),pending=deferred(),c=controller(a);let work;
 if(kind==='detail'){a.incidentContext=()=>pending.promise;work=c.openContext();}else{await c.openContext();if(kind==='authorization'){a.incidentContextEdit=()=>pending.promise;work=c.beginContext();}else{await c.beginContext();if(kind==='comparison'){a.incidentContext=()=>pending.promise;work=c.contextLatest();}else{a.assessIncidentContext=()=>pending.promise;work=c.saveContext(fields);}}}
 await new Promise(resolve=>setImmediate(resolve));c.setOrganization(other);pending.resolve(kind==='authorization'?{incident:item(),canEdit:true}:result());await work;assert.equal(c.state.organization,other);assert.equal(c.state.item,null);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.equal(c.state.contextEditing,false);}
});
test('context denial clears private snapshots and pending comparison cannot restore them',async()=>{
 const a=mock(),pending=deferred(),c=controller(a);await c.openContext();await c.beginContext();a.incidentContext=()=>pending.promise;const work=c.contextLatest();a.assessIncidentContext=async()=>{throw{status:403};};await c.saveContext(fields);pending.resolve(result(8));await work;assert.equal(c.state.phase,'error');assert.equal(c.state.item,null);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.equal(c.state.contextEditing,false);
});
test('old401 cannot expire new organization and confirmed context write cannot replay after failed GET',async()=>{
 const a=mock(),pending=deferred();let expired=0;const c=controller(a,()=>expired++);a.incidentContext=()=>pending.promise;const work=c.openContext();c.setOrganization(other);pending.reject({status:401});await work;assert.equal(expired,0);
 c.setOrganization(o);c.emit({phase:'detail',item:item()});a.incidentContext=async()=>item();await c.openContext();await c.beginContext();let writes=0;a.assessIncidentContext=async()=>{writes++;return result();};a.incident=async()=>{throw{status:503};};await c.saveContext(fields);await c.saveContext(fields);assert.equal(writes,1);assert.equal(c.state.phase,'context');assert.equal(c.state.contextEditing,false);
});
test('context gateway permits exact PUT and rejects force parameters or extra routes',()=>{
 const root=`https://localhost:7443/api/organizations/${o}/incidents/${i}/context`;assert.equal(resolveRoute(new URL(root),'PUT'),'PUT');for(const path of [root+'?force=true',root+'?expectedRevision=1',root+'/history',root+'/extra'])assert.ok(!resolveRoute(new URL(path),'PUT'));
});

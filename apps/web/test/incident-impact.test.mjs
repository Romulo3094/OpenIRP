import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const item=(revision=1,extra={})=>({id:i,organizationId:o,categoryId:id,title:'Synthetic incident',description:null,status:'REGISTERED',revision,severity:null,createdAt:'2026-10-31T12:00:00Z',confidentialityImpact:null,integrityImpact:null,availabilityImpact:null,isImpactAssessmentComplete:false,...extra});
const fields={confidentialityImpact:'None',integrityImpact:null,availabilityImpact:'High',reason:'Human evaluation'};
const result=(revision=2,extra={})=>item(revision,{confidentialityImpact:'None',integrityImpact:null,availabilityImpact:'High',...extra});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incidentImpact:async()=>item(),incidentImpactContext:async()=>({incident:item(),canEdit:true}),assessIncidentImpact:async()=>result(),incident:async()=>result(),incidentEvents:async()=>({items:[],nextAfterRevision:null})});
function controller(a=mock(),expire=()=>{}){const c=new IncidentController(a,()=>{},expire);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:item()});return c;}
test('CIA command preserves explicit None and null, whitelists fields and refreshes CSRF',async()=>{
 const calls=[];const a=new AccessApi(async(p,opt)=>{calls.push({p,opt});return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:result()));});
 await a.assessIncidentImpact(o,i,1,{...fields,expectedRevision:99,organizationId:other,severity:'Low',status:'CLOSED'});
 assert.equal(calls[1].opt.method,'PUT');assert.equal(calls[1].opt.headers['X-CSRF-TOKEN'],'qa');assert.deepEqual(JSON.parse(calls[1].opt.body),{...fields,expectedRevision:1});assert.match(calls[1].p,/\/impact$/);
 const count=calls.length;for(const f of [{...fields,integrityImpact:undefined},{...fields,availabilityImpact:'Unknown'},{...fields,reason:''},{...fields,reason:'x'.repeat(2001)}])await assert.rejects(a.assessIncidentImpact(o,i,1,f));assert.equal(calls.length,count);
});
test('CIA snapshots reject missing dimensions, numeric enums, mixed scopes and false completion',async()=>{
 let data=item();const a=new AccessApi(async()=>new Response(JSON.stringify(data)));await a.incidentImpact(o,i);
 for(const bad of [item(1,{confidentialityImpact:undefined}),item(1,{integrityImpact:0}),item(1,{isImpactAssessmentComplete:true}),item(1,{organizationId:other}),item(1,{id}),item(1,{confidentialityImpact:'None',integrityImpact:'Low',availabilityImpact:'Medium'})]){data=bad;await assert.rejects(a.incidentImpact(o,i));}
 data=item(1,{confidentialityImpact:'None',integrityImpact:'Low',availabilityImpact:'Medium',isImpactAssessmentComplete:true});await a.incidentImpact(o,i);
});
test('CIA success must confirm scope, exact next revision and every submitted dimension',async()=>{
 let data=result();const a=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:data)));
 for(const bad of [result(3),result(2,{organizationId:other}),result(2,{confidentialityImpact:null}),result(2,{integrityImpact:'None'}),result(2,{isImpactAssessmentComplete:true})]){data=bad;await assert.rejects(a.assessIncidentImpact(o,i,1,fields));}
});
test('returning complete CIA to all unknown is explicit and never assumes None',async()=>{
 const a=new AccessApi();let body;a.incidentCommand=async(p,m,b)=>{body=b;return item(5);};const unknown={confidentialityImpact:null,integrityImpact:null,availabilityImpact:null,reason:'New evidence required'};
 const saved=await a.assessIncidentImpact(o,i,4,unknown);assert.deepEqual(body,{...unknown,expectedRevision:4});assert.equal(saved.isImpactAssessmentComplete,false);assert.equal(saved.severity,null);
});
test('opening CIA editor refreshes authorized revision and terminal context stays read-only',async()=>{
 const a=mock(),c=controller(a);await c.openImpact();a.incidentImpactContext=async()=>({incident:item(8),canEdit:true});await c.beginImpact();assert.equal(c.state.editBase.revision,8);
 a.incidentImpactContext=async()=>({incident:item(9,{status:'CLOSED'}),canEdit:false});await c.beginImpact();assert.equal(c.state.impactEditing,false);assert.equal(c.state.editBase,null);assert.equal(c.state.item.status,'CLOSED');
});
test('CIA conflict preserves original revision and comparison never adopts it or resubmits',async()=>{
 const a=mock(),c=controller(a);let writes=0;a.assessIncidentImpact=async(o,i,r)=>{writes++;assert.equal(r,1);throw{status:409};};await c.openImpact();await c.beginImpact();await c.saveImpact(fields);assert.equal(c.state.conflict,true);
 a.incidentImpact=async()=>result(6);await c.impactLatest();assert.equal(c.state.latest.revision,6);assert.equal(c.state.editBase.revision,1);await c.saveImpact(fields);assert.equal(writes,1);
});
test('uncertain CIA outcome blocks replay while explicit400 remains recoverable',async()=>{
 for(const e of [new Error('network'),{status:500},{status:502},{status:400}]){const a=mock(),c=controller(a);let writes=0;a.assessIncidentImpact=async()=>{writes++;throw e;};await c.openImpact();await c.beginImpact();await c.saveImpact(fields);await c.saveImpact(fields);assert.equal(c.state.uncertain,e.status!==400);assert.equal(writes,e.status===400?2:1);assert.equal(c.state.editBase.revision,1);}
});
test('CIA double submit and navigation during save produce one evaluation',async()=>{
 const a=mock(),pending=deferred(),c=controller(a);let writes=0;a.assessIncidentImpact=()=>{writes++;return pending.promise;};await c.openImpact();await c.beginImpact();const work=c.saveImpact(fields);await c.saveImpact(fields);await c.openImpact();await c.open(i);pending.resolve(result());await work;assert.equal(writes,1);assert.equal(c.state.phase,'impact');assert.match(c.state.savedMessage,/CIA guardada/);
});
test('scope switches invalidate pending CIA detail, context, comparison and write',async()=>{
 for(const kind of ['detail','context','comparison','write']){const a=mock(),pending=deferred(),c=controller(a);let work;
 if(kind==='detail'){a.incidentImpact=()=>pending.promise;work=c.openImpact();}else{await c.openImpact();if(kind==='context'){a.incidentImpactContext=()=>pending.promise;work=c.beginImpact();}else{await c.beginImpact();if(kind==='comparison'){a.incidentImpact=()=>pending.promise;work=c.impactLatest();}else{a.assessIncidentImpact=()=>pending.promise;work=c.saveImpact(fields);}}}
 await new Promise(resolve=>setImmediate(resolve));c.setOrganization(other);pending.resolve(kind==='context'?{incident:item(),canEdit:true}:result());await work;assert.equal(c.state.organization,other);assert.equal(c.state.item,null);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.equal(c.state.impactEditing,false);}
});
test('CIA permission denial clears private snapshots and invalidates pending comparison',async()=>{
 const a=mock(),pending=deferred(),c=controller(a);await c.openImpact();await c.beginImpact();a.incidentImpact=()=>pending.promise;const work=c.impactLatest();a.assessIncidentImpact=async()=>{throw{status:403};};await c.saveImpact(fields);pending.resolve(result(7));await work;assert.equal(c.state.phase,'error');assert.equal(c.state.item,null);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.equal(c.state.impactEditing,false);
});
test('CIA stale401 cannot expire newer organization but current401 does',async()=>{
 const a=mock(),pending=deferred();let expired=0;const c=controller(a,()=>expired++);a.incidentImpact=()=>pending.promise;const work=c.openImpact();c.setOrganization(other);pending.reject({status:401});await work;assert.equal(expired,0);
 c.setOrganization(o);c.emit({phase:'detail',item:item()});a.incidentImpact=async()=>{throw{status:401};};await c.openImpact();assert.equal(expired,1);
});
test('confirmed CIA write followed by failed detail query is not replayable',async()=>{
 const a=mock(),c=controller(a);await c.openImpact();await c.beginImpact();let writes=0;a.assessIncidentImpact=async()=>{writes++;return result();};a.incident=async()=>{throw{status:503};};await c.saveImpact(fields);await c.saveImpact(fields);assert.equal(writes,1);assert.equal(c.state.phase,'impact');assert.equal(c.state.impactEditing,false);assert.equal(c.state.editBase,null);
});
test('CIA gateway exposes only the exact write and denies force or unrelated state routes',()=>{
 const root=`https://localhost:7443/api/organizations/${o}/incidents/${i}/impact`;assert.equal(resolveRoute(new URL(root),'PUT'),'PUT');assert.equal(resolveRoute(new URL(root)),'PUT');
 for(const path of [root+'?force=true',root+'?expectedRevision=1',root+'/history',root+'/../cia'])assert.ok(!resolveRoute(new URL(path),'PUT'));
});

test('CIA history retains explicit None and unknown snapshots and rejects missing dimensions',async()=>{
 let event={id,incidentId:i,revision:2,action:'IMPACT_ASSESSED',reason:'Human evaluation',occurredAt:'2026-10-31T12:00:00Z',confidentialityImpact:'None',integrityImpact:null,availabilityImpact:'High'};
 const a=new AccessApi(async()=>new Response(JSON.stringify({items:[event],nextAfterRevision:null})));const page=await a.incidentEvents(o,i);assert.equal(page.items[0].confidentialityImpact,'None');assert.equal(page.items[0].integrityImpact,null);
 event={...event,integrityImpact:undefined};await assert.rejects(a.incidentEvents(o,i));
});

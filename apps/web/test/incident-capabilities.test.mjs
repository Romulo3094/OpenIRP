import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',assessmentId='cccccccc-cccc-cccc-cccc-cccccccccccc';
const item=(revision=1,status='REGISTERED')=>({id:i,organizationId:o,categoryId:id,title:'Synthetic incident',description:null,status,revision,severity:null,createdAt:'2026-10-31T12:00:00Z'});
const cap=(extra={})=>({capabilityId:id,code:'BACKUP',name:'Backup',isActive:true,catalogRevision:1,organizationAvailability:'Available',organizationNotes:'Synthetic general note',organizationCapabilityRevision:2,overrideAvailability:null,effectiveAvailability:'Available',source:'OrganizationProfile',limitations:null,assessmentId:null,assessedAtRevision:null,reason:null,...extra});
const page=(incidentRevision=1,items=[cap()],nextSkip=null)=>({items,nextSkip,incidentRevision});
const fields={availability:'Unknown',limitations:'Synthetic limitation',reason:'Human observation'};
const changed=(availability='Unknown',extra={})=>cap({assessmentId,assessedAtRevision:2,overrideAvailability:availability,effectiveAvailability:availability??'Available',source:availability===null?'OrganizationProfile':'IncidentAssessment',limitations:fields.limitations,reason:fields.reason,...extra});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incident:async()=>item(),incidentChangeContext:async()=>({incident:item(),canEdit:true}),incidentCapabilities:async()=>page(),assessIncidentCapability:async()=>({capability:changed(),incidentRevision:2}),incidentEvents:async()=>({items:[],nextAfterRevision:null})});
function controller(a=mock(),expire=()=>{}){const c=new IncidentController(a,()=>{},expire);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:item()});return c;}
test('capability client sends explicit Unknown versus inheritance and all frozen versions with CSRF',async()=>{
 let result={capability:changed(),incidentRevision:2};const calls=[];const a=new AccessApi(async(p,opt)=>{calls.push({p,opt});return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:result));});
 await a.assessIncidentCapability(o,i,1,cap(),{...fields,expectedRevision:99,expectedCatalogRevision:88,organizationId:other});
 assert.deepEqual(JSON.parse(calls[1].opt.body),{...fields,expectedRevision:1,expectedOrganizationCapabilityRevision:2,expectedCatalogRevision:1});assert.equal(calls[1].opt.headers['X-CSRF-TOKEN'],'qa');assert.equal(calls[1].opt.method,'PUT');
 result={capability:changed(null),incidentRevision:2};await a.assessIncidentCapability(o,i,1,cap(),{...fields,availability:null});assert.equal(JSON.parse(calls[3].opt.body).availability,null);
 const n=calls.length;for(const f of [{...fields,availability:undefined},{...fields,availability:'inherit'},{...fields,reason:''},{...fields,limitations:'x'.repeat(2001)}])await assert.rejects(a.assessIncidentCapability(o,i,1,cap(),f));assert.equal(calls.length,n);
});
test('capability pages reject inconsistent effective states, sources, revisions and cursors',async()=>{
 let result=page();const a=new AccessApi(async()=>new Response(JSON.stringify(result)));await a.incidentCapabilities(o,i);
 for(const bad of [page(0),page(1,[cap({source:'IncidentAssessment'})]),page(1,[cap({isActive:false})]),page(1,[cap({organizationCapabilityRevision:0})]),page(1,[cap({assessmentId})]),page(1,[cap(),cap()]),page(1,[cap()],1),page(1,[cap({overrideAvailability:'Unknown'})])]){result=bad;await assert.rejects(a.incidentCapabilities(o,i));}
 result=page(2,[changed('Unknown',{isActive:false,source:'InactiveCatalog'})]);await a.incidentCapabilities(o,i);
});
test('receipts reject wrong identity, state and dependency preconditions even on HTTP200',async()=>{
 let result={capability:changed(),incidentRevision:2};const a=new AccessApi(async p=>new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:result)));
 for(const bad of [{...result,incidentRevision:3},{...result,capability:changed('Unknown',{capabilityId:other})},{...result,capability:changed('Unknown',{catalogRevision:2})},{...result,capability:changed('Unknown',{organizationCapabilityRevision:3})},{...result,capability:changed('Available')},{...result,capability:changed('Unknown',{limitations:'Different'})}]){result=bad;await assert.rejects(a.assessIncidentCapability(o,i,1,cap(),fields));}
});
test('inactive capability can only restore inheritance and preserves assessment identity',async()=>{
 const base=changed('Available',{isActive:false,source:'InactiveCatalog',effectiveAvailability:'Unknown'});const a=new AccessApi();let commands=0;a.incidentCommand=async()=>{commands++;return{capability:changed(null,{isActive:false,source:'InactiveCatalog',effectiveAvailability:'Unknown',assessedAtRevision:3}),incidentRevision:3};};
 await assert.rejects(a.assessIncidentCapability(o,i,2,base,fields));assert.equal(commands,0);const result=await a.assessIncidentCapability(o,i,2,base,{...fields,availability:null});assert.equal(result.capability.assessmentId,assessmentId);assert.equal(commands,1);
});
test('dependency-only conflict leaves incident revision and all edit preconditions frozen',async()=>{
 const a=mock(),c=controller(a);let writes=0;a.assessIncidentCapability=async(o,i,r,b)=>{writes++;assert.equal(r,1);assert.equal(b.organizationCapabilityRevision,2);throw{status:409};};
 await c.openCapabilities();await c.beginCapability(id);await c.saveCapability(fields);assert.equal(c.state.conflict,true);
 a.incidentCapabilities=async()=>page(1,[cap({organizationCapabilityRevision:3,organizationAvailability:'Unavailable',effectiveAvailability:'Unavailable'})]);await c.capabilityLatest();assert.equal(c.state.capabilityLatest.incidentRevision,1);assert.equal(c.state.capabilityLatest.capability.organizationCapabilityRevision,3);assert.equal(c.state.editBase.revision,1);assert.equal(c.state.capabilityBase.organizationCapabilityRevision,2);await c.saveCapability(fields);assert.equal(writes,1);
});
test('changed page revision or duplicate identity blocks combining pages and starting writes',async()=>{
 for(const kind of ['revision','duplicate']){const a=mock(),c=controller(a);a.incidentCapabilities=async(o,i,skip)=>skip===0?page(1,[cap()],50):page(kind==='revision'?2:1,[cap({capabilityId:kind==='revision'?other:id})]);await c.openCapabilities();await c.loadCapabilities();assert.equal(c.state.capabilitiesChanged,true);await c.beginCapability(id);assert.equal(c.state.capabilityBase,null);assert.equal(c.state.capabilities.length,1);}
});
test('opening an editor rereads dependency context and never silently selects a moved capability',async()=>{
 const a=mock(),c=controller(a);await c.openCapabilities();a.incidentCapabilities=async()=>page(1,[cap({catalogRevision:4,organizationCapabilityRevision:5})]);await c.beginCapability(id);assert.equal(c.state.capabilityBase.catalogRevision,4);assert.equal(c.state.capabilityBase.organizationCapabilityRevision,5);
 a.incidentCapabilities=async()=>page(1,[]);await c.beginCapability(id);assert.equal(c.state.capabilityBase,null);assert.equal(c.state.capabilitiesChanged,true);
});
test('scope changes invalidate pending list, context, dependency, comparison and write replies',async()=>{
 for(const kind of ['list','context','dependencies','comparison','write']){const a=mock(),pending=deferred(),c=controller(a);let work;
 if(kind==='list'){a.incidentCapabilities=()=>pending.promise;work=c.openCapabilities();}else{await c.openCapabilities();if(kind==='context'){a.incidentChangeContext=()=>pending.promise;work=c.beginCapability(id);}else if(kind==='dependencies'){a.incidentCapabilities=()=>pending.promise;work=c.beginCapability(id);}else{await c.beginCapability(id);if(kind==='comparison'){a.incidentCapabilities=()=>pending.promise;work=c.capabilityLatest();}else{a.assessIncidentCapability=()=>pending.promise;work=c.saveCapability(fields);}}}
 await new Promise(resolve=>setImmediate(resolve));c.setOrganization(other);pending.resolve(kind==='context'?{incident:item(),canEdit:true}:kind==='write'?{capability:changed(),incidentRevision:2}:page());await work;assert.equal(c.state.organization,other);assert.equal(c.state.item,null);assert.equal(c.state.capabilityBase,null);assert.equal(c.state.capabilityLatest,null);assert.deepEqual(c.state.capabilities,[]);}
});
test('double submit and navigation during save cannot create another evaluation',async()=>{
 const a=mock(),pending=deferred(),c=controller(a);let writes=0;a.assessIncidentCapability=()=>{writes++;return pending.promise;};await c.openCapabilities();await c.beginCapability(id);const work=c.saveCapability(fields);await c.saveCapability(fields);await c.openCapabilities();await c.open(i);pending.resolve({capability:changed(),incidentRevision:2});await work;assert.equal(writes,1);assert.equal(c.state.phase,'capabilities');assert.match(c.state.savedMessage,/guardada/);
});
test('uncertain write outcome never enables replay; explicit400 remains recoverable',async()=>{
 for(const error of [new Error('network'),{status:502},{status:500},{status:400}]){const a=mock(),c=controller(a);let writes=0;a.assessIncidentCapability=async()=>{writes++;throw error;};await c.openCapabilities();await c.beginCapability(id);await c.saveCapability(fields);assert.equal(c.state.uncertain,error.status!==400);await c.saveCapability(fields);assert.equal(writes,error.status===400?2:1);assert.equal(c.state.capabilityBase.organizationCapabilityRevision,2);}
});
test('authoritative denial clears all private capability state and invalidates comparison replies',async()=>{
 const a=mock(),pending=deferred();let expired=0;const c=controller(a,()=>expired++);await c.openCapabilities();await c.beginCapability(id);a.incidentCapabilities=()=>pending.promise;const work=c.capabilityLatest();a.assessIncidentCapability=async()=>{throw{status:403};};await c.saveCapability(fields);pending.resolve(page());await work;assert.equal(c.state.phase,'error');assert.equal(c.state.capabilityBase,null);assert.equal(c.state.capabilityLatest,null);assert.deepEqual(c.state.capabilities,[]);
 c.emit({phase:'detail',item:item()});a.incident=async()=>{throw{status:401};};await c.openCapabilities();assert.equal(expired,1);
});
test('terminal contexts have no editor and failed follow-up read cannot replay confirmed evaluation',async()=>{
 const a=mock(),c=controller(a);await c.openCapabilities();a.incidentChangeContext=async()=>({incident:item(3,'CLOSED'),canEdit:false});await c.beginCapability(id);assert.equal(c.state.capabilityBase,null);assert.equal(c.state.capabilitiesChanged,true);
 a.incidentChangeContext=async()=>({incident:item(),canEdit:true});await c.openCapabilities();await c.beginCapability(id);let writes=0;a.assessIncidentCapability=async()=>{writes++;return{capability:changed(),incidentRevision:2};};a.incident=async()=>{throw{status:503};};await c.saveCapability(fields);await c.saveCapability(fields);assert.equal(writes,1);assert.equal(c.state.phase,'error');assert.equal(c.state.capabilityBase,null);
});
test('capability gateway is exact, bounded and keeps bounded profile and global catalog routes',()=>{
 const root=`https://localhost:7443/api/organizations/${o}`,p=root+`/incidents/${i}/capabilities`;
 assert.equal(resolveRoute(new URL(p+'?skip=50&limit=50')),'GET');assert.equal(resolveRoute(new URL(p+'/'+id),'PUT'),'PUT');
 for(const path of [p+'?skip=1&skip=2',p+'?limit=0',p+'?limit=101',p+'?skip=1000001',p+'?includeInactive=invalid',p+'/'+id+'?force=true',root+'/capabilities/'+id+'?force=true','https://localhost:7443/api/catalogs/capabilities/'+id+'?force=true'])assert.ok(!resolveRoute(new URL(path),'PUT'));
});

test('saving a capability reloads its original catalog page and keeps Evaluation selected',async()=>{
 const a=mock(),c=controller(a);const requested=[];
 a.incidentCapabilities=async(o,i,skip)=>{requested.push(skip);return skip===0?page(1,[cap()],50):page(1,[cap({capabilityId:other})]);};
 await c.openCapabilities();await c.loadCapabilities();await c.beginCapability(other);
 a.assessIncidentCapability=async()=>({capability:changed('Unavailable',{capabilityId:other}),incidentRevision:2});
 a.incident=async()=>item(2);
 a.incidentCapabilities=async(o,i,skip)=>{requested.push(skip);return page(2,[changed('Unavailable',{capabilityId:other})]);};
 await c.saveCapability({...fields,availability:'Unavailable'});
 assert.equal(c.state.phase,'capabilities');assert.equal(c.state.item.revision,2);
 assert.equal(c.state.capabilityBase,null);assert.equal(c.state.editBase,null);
 assert.equal(c.state.capabilities[0].effectiveAvailability,'Unavailable');
 assert.equal(c.state.capabilityLocations[other],50);assert.equal(requested.at(-1),50);
 assert.match(c.state.savedMessage,/guardada/);
});

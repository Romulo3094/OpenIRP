import test from 'node:test';
import assert from 'node:assert/strict';
import { IncidentController } from '../public/incidents.js';
import { AccessApi, ApiError } from '../public/api.js';
import { resolveRoute } from '../server.mjs';
const org='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',cat='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const item=(organizationId=org)=>({id,organizationId,categoryId:cat,title:'QA incident',description:null,status:'REGISTERED',revision:1,severity:null,maximumSeverityReached:null,createdAt:'2026-10-31T01:00:00Z'});
const fields={categoryId:cat,title:'  QA incident  ',description:'文'.repeat(4000)};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const base=()=>({incidents:async()=>({items:[item()],nextSkip:null}),categories:async()=>({items:[{id:cat,name:'Phishing',isActive:true}],nextSkip:null}),incident:async()=>item(),incidentEvents:async()=>({items:[],nextAfterRevision:null}),createIncident:async()=>item()});
function controller(api=base(),expired=()=>{},saved=()=>{}){const c=new IncidentController(api,()=>{},expired,saved);c.setOrganizations([{id:org},{id:other}]);c.setOrganization(org);return c;}

test('detail, categories and stale 401 cannot cross tenant or logout generations',async()=>{
 for(const operation of ['open','begin','list']){
  const pending=deferred();let expired=0;const api=base();api[operation==='open'?'incident':operation==='begin'?'categories':'incidents']=()=>pending.promise;
  const c=controller(api,()=>expired++);const work=c[operation](operation==='open'?id:undefined);c.setOrganization(other);pending.reject({status:401});await work;
  assert.equal(expired,0);assert.equal(c.state.organization,other);assert.equal(c.state.item,null);assert.deepEqual(c.state.items,[]);assert.deepEqual(c.state.categories,[]);
 }
});
test('late detail and history successes lose authority after membership revocation',async()=>{
 for(const history of [false,true]){
  const pending=deferred(),api=base();api[history?'incidentEvents':'incident']=()=>pending.promise;
  const c=controller(api);const work=c.open(id);if(history)await new Promise(resolve=>setImmediate(resolve));c.setOrganizations([]);
  pending.resolve(history?{items:[],nextAfterRevision:null}:item());await work;assert.equal(c.state.organization,'');assert.equal(c.state.item,null);assert.deepEqual(c.state.events,[]);
 }
});
test('double submit creates one write, confirms result and then loads history',async()=>{
 const api=base(),pending=deferred();let writes=0,saved=0;api.createIncident=()=>{writes++;return pending.promise;};const c=controller(api,()=>{},()=>saved++);await c.begin();
 const first=c.create(fields),second=c.create(fields);assert.equal(c.state.phase,'saving');pending.resolve(item());await Promise.all([first,second]);assert.equal(writes,1);assert.equal(saved,1);assert.equal(c.state.created,true);assert.equal(c.state.item.id,id);
});
test('uncertain transport, malformed success and 5xx never enable blind repeat',async()=>{
 for(const failure of [new Error('network'),{status:502},new SyntaxError('invalid success')]){
  const api=base();let writes=0;api.createIncident=async()=>{writes++;throw failure;};const c=controller(api);await c.begin();await c.create(fields);assert.equal(c.state.uncertain,true);await c.create(fields);assert.equal(writes,1);assert.equal(c.state.created,false);
 }
});
test('explicit 400 is recoverable, 403 is denied and active 401 expires session',async()=>{
 for(const status of [400,403,401]){let writes=0,expired=0;const api=base();api.createIncident=async()=>{writes++;throw{status};};const c=controller(api,()=>expired++);await c.begin();await c.create(fields);assert.equal(c.state.uncertain,false);await c.create(fields);assert.equal(writes,status===403?1:2);assert.equal(expired,status===401?2:0);}
});
test('history denial removes previously authorized detail instead of leaving stale data',async()=>{
 const api=base();api.incidentEvents=async()=>{throw{status:403};};const c=controller(api);await c.open(id);assert.equal(c.state.phase,'error');assert.equal(c.state.item,null);assert.deepEqual(c.state.events,[]);
});
test('write completion after a scope reset cannot inject a created incident into another organization',async()=>{
 const api=base(),pending=deferred();api.createIncident=()=>pending.promise;let saved=0;const c=controller(api,()=>{},()=>saved++);await c.begin();const work=c.create(fields);c.setOrganization(other);pending.resolve(item());await work;assert.equal(c.state.item,null);assert.equal(saved,0);
});
test('active categories paginate explicitly and unavailable selection never writes',async()=>{
 const api=base();let calls=[];api.categories=async skip=>{calls.push(skip);return{items:[{id:cat,name:'QA',isActive:true}],nextSkip:skip===0?100:null};};const c=controller(api);await c.begin();await c.categories();assert.deepEqual(calls,[0,100]);await assert.rejects(c.create({...fields,categoryId:id}));
});
test('client uses fresh CSRF, whitelists write fields and accepts UTF8 descriptions',async()=>{
 const calls=[];const api=new AccessApi(async(path,options)=>{calls.push({path,options});return new Response(JSON.stringify(path.endsWith('/csrf')?{token:'qa-csrf'}:item()));});
 await api.createIncident(org,{...fields,organizationId:other,status:'CLOSED',severity:'Low'});assert.equal(calls.length,2);assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'qa-csrf');assert.equal(calls[1].options.credentials,'same-origin');assert.deepEqual(JSON.parse(calls[1].options.body),{categoryId:cat,title:'QA incident',description:fields.description});
});
test('detail and creation replies reject wrong organization or incident identities',async()=>{
 let response=item(other);const api=new AccessApi(async path=>new Response(JSON.stringify(path.endsWith('/csrf')?{token:'qa'}:response)));
 await assert.rejects(api.incident(org,id));await assert.rejects(api.createIncident(org,fields));response={...item(),id:cat};await assert.rejects(api.incident(org,id));
});
test('history validates increasing revisions, exact incident and bounded cursors',async()=>{
 const e={id:cat,incidentId:id,revision:1,action:'REGISTERED',reason:null,occurredAt:'2026-10-31T01:00:00Z'};let response={items:[e],nextAfterRevision:1};const api=new AccessApi(async()=>new Response(JSON.stringify(response)));await api.incidentEvents(org,id);
 for(const wrong of [{items:[{...e,incidentId:cat}],nextAfterRevision:null},{items:[e,e],nextAfterRevision:1},{items:[],nextAfterRevision:1},{items:[e],nextAfterRevision:2}]){response=wrong;await assert.rejects(api.incidentEvents(org,id));}
});
test('gateway permits only exact new routes and bounded unambiguous parameters',()=>{
 const root=`https://localhost:7443/api/organizations/${org}/incidents`;
 assert.equal(resolveRoute(new URL(root),'POST'),'POST');assert.equal(resolveRoute(new URL(root+'?skip=0'),'POST'),'GET');assert.equal(resolveRoute(new URL(root+'/'+id)),'GET');
 assert.equal(resolveRoute(new URL(root+'/'+id+'/events?afterRevision=50&limit=50')),'GET');
 for(const suffix of ['/../users','/'+id+'?scope=all','/'+id+'/events?afterRevision=-1','/'+id+'/events?afterRevision=1&afterRevision=2','/'+id+'/events?afterRevision=9007199254740992'])assert.ok(!resolveRoute(new URL(root+suffix)));
 assert.equal(resolveRoute(new URL('https://localhost:7443/api/catalogs/incident-categories?skip=0&limit=100')),'GET');
 assert.ok(!resolveRoute(new URL('https://localhost:7443/api/catalogs/incident-categories?includeInactive=invalid')));
});

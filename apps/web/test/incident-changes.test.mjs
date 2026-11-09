import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { resolveRoute } from '../server.mjs';
const org='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',cat='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',member='cccccccc-cccc-cccc-cccc-cccccccccccc';
const item=(revision=1)=>({id,organizationId:org,categoryId:cat,title:'Original',description:'Original description',status:'REGISTERED',revision,severity:null,assignedMembershipId:null,createdAt:'2026-10-31T02:00:00Z'});
const fields={categoryId:cat,title:'My edit',description:'Typed draft',reason:'Verified correction'};
const candidate={membershipId:member,email:'qa@example.test',role:'Analyst'};
const page=(revision=1,items=[candidate])=>({organizationId:org,incidentId:id,incidentRevision:revision,items,nextSkip:null});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const api=()=>({incidentChangeContext:async()=>({incident:item(),canEdit:true,canAssign:true}),incidentAssignees:async()=>page(),categories:async()=>({items:[],nextSkip:null}),incident:async()=>item(2),incidentEvents:async()=>({items:[],nextAfterRevision:null}),changeIncident:async()=>item(2)});
function controller(a=api(),expired=()=>{},saved=()=>{}){const c=new IncidentController(a,()=>{},expired,saved);c.setOrganizations([{id:org},{id:other}]);c.setOrganization(org);c.emit({phase:'detail',item:item()});return c;}

test('conflict preserves frozen edit revision; latest is read-only until explicit restart',async()=>{
 const a=api(),calls=[];let revision=1,conflict=true;a.incidentChangeContext=async()=>({incident:item(revision),canEdit:true,canAssign:true});a.changeIncident=async(o,i,r,m,f)=>{calls.push({r,m,f});if(conflict)throw{status:409};return item(r+1);};
 const c=controller(a);await c.beginChange('edit');await c.change(fields);assert.equal(c.state.conflict,true);assert.equal(c.state.editBase.revision,1);await c.latest();assert.equal(c.state.latest.revision,2);assert.equal(c.state.editBase.revision,1);
 await c.change(fields);assert.equal(calls.length,1);revision=2;conflict=false;await c.beginChange('edit');assert.equal(c.state.editBase.revision,2);assert.equal(calls.length,1);await c.change(fields);assert.equal(calls[1].r,2);assert.equal(c.state.item.revision,3);
});
test('double PUT and navigation during saving cannot produce a second write',async()=>{
 const a=api(),pending=deferred();let calls=0;a.changeIncident=()=>{calls++;return pending.promise;};const c=controller(a);await c.beginChange('edit');const work=c.change(fields);await c.change(fields);await c.open(id);await c.beginChange('assignment');pending.resolve(item(2));await work;assert.equal(calls,1);assert.equal(c.state.phase,'detail');
});
test('uncertain PUT outcomes block all replays and preserve the original revision',async()=>{
 for(const error of [new Error('network'),{status:500},{status:502}]){const a=api();let calls=0;a.changeIncident=async()=>{calls++;throw error;};const c=controller(a);await c.beginChange('edit');await c.change(fields);assert.equal(c.state.uncertain,true);await c.latest();await c.change(fields);assert.equal(calls,1);assert.equal(c.state.editBase.revision,1);}
});
test('scope changes invalidate pending context, candidates, comparison and writes',async()=>{
 for(const phase of ['context','candidates','latest','write']){
  const a=api(),pending=deferred();let expired=0,saved=0;const c=controller(a,()=>expired++,()=>saved++);let work;
  if(phase==='context'){a.incidentChangeContext=()=>pending.promise;work=c.beginChange('edit');}
  else if(phase==='candidates'){a.incidentAssignees=()=>pending.promise;work=c.beginChange('assignment');await new Promise(resolve=>setImmediate(resolve));}
  else {await c.beginChange('edit');if(phase==='latest'){a.incident=()=>pending.promise;work=c.latest();}else{a.changeIncident=()=>pending.promise;work=c.change(fields);}}
  c.setOrganization(other);pending.reject({status:401});await work;assert.equal(c.state.organization,other);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.deepEqual(c.state.candidates,[]);assert.equal(expired,0);assert.equal(saved,0);
 }
});
test('a changed incident revision during candidate pagination is never adopted',async()=>{
 const a=api();a.incidentAssignees=async()=>page(2);const c=controller(a);await c.beginChange('assignment');assert.equal(c.state.conflict,true);assert.equal(c.state.editBase.revision,1);assert.deepEqual(c.state.candidates,[]);
});
test('explicit unassignment is supported; missing and revoked targets do not write',async()=>{
 const a=api(),calls=[];a.incidentChangeContext=async()=>({incident:{...item(),assignedMembershipId:member},canEdit:true,canAssign:true});a.changeIncident=async(...args)=>{calls.push(args);return item(2);};const c=controller(a);await c.beginChange('assignment');await assert.rejects(c.change({reason:'Why'}));assert.equal(calls.length,0);await c.change({assignedMembershipId:null,reason:'Shift ended'});assert.equal(calls[0][4].assignedMembershipId,null);
 const d=controller(a);await d.beginChange('assignment');a.incidentAssignees=async()=>page(1,[]);await d.assignees(true);await assert.rejects(d.change({assignedMembershipId:member,reason:'No longer eligible'}));assert.equal(calls.length,1);
});
test('historical inactive category can stay unchanged while unrelated categories are rejected',async()=>{
 const c=controller();await c.beginChange('edit');assert.deepEqual(c.state.categories,[]);await assert.rejects(c.change({...fields,categoryId:member}));await c.change(fields);assert.equal(c.state.item.revision,2);
});
test('terminal context stays read-only and denied writes remove private change state',async()=>{
 const a=api();a.incidentChangeContext=async()=>({incident:{...item(),status:'DISCARDED'},canEdit:false,canAssign:false});const c=controller(a);await c.beginChange('edit');assert.equal(c.state.phase,'detail');assert.equal(c.state.editBase,null);
 for(const status of [401,403,404]){const b=api();let expired=0;b.changeIncident=async()=>{throw{status};};const d=controller(b,()=>expired++);await d.beginChange('edit');await d.change(fields);assert.equal(d.state.phase,'error');assert.equal(d.state.editBase,null);assert.equal(d.state.item,null);assert.equal(expired,status===401?1:0);}
});
test('candidate retries and comparison failures do not discard a form or imply a successful write',async()=>{
 const a=api();a.incidentAssignees=async()=>{throw{status:503};};a.incident=async()=>{throw new Error('offline');};const c=controller(a);await c.beginChange('assignment');assert.equal(c.state.candidateError,503);assert.equal(c.state.phase,'change');await c.latest();assert.equal(c.state.latestError,0);assert.equal(c.state.editBase.revision,1);
});
test('PUT client whitelists body, freezes revision and refreshes CSRF for each explicit request',async()=>{
 const calls=[];const client=new AccessApi(async(path,options)=>{calls.push({path,options});return new Response(JSON.stringify(path.endsWith('/csrf')?{token:'qa-token'}:item(6)));});
 await client.changeIncident(org,id,5,'edit',{...fields,organizationId:other,expectedRevision:99,status:'CLOSED',severity:'Low'});assert.equal(calls[1].options.method,'PUT');assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'qa-token');assert.deepEqual(JSON.parse(calls[1].options.body),{...fields,expectedRevision:5});
 await client.changeIncident(org,id,5,'assignment',{assignedMembershipId:null,reason:'Explicit unassign',status:'CLOSED'});assert.deepEqual(JSON.parse(calls[3].options.body),{assignedMembershipId:null,reason:'Explicit unassign',expectedRevision:5});
 const before=calls.length;for(const bad of [{reason:'Missing target'},{assignedMembershipId:null,reason:''}])await assert.rejects(client.changeIncident(org,id,5,'assignment',bad));assert.equal(calls.length,before);
});
test('client rejects mixed scopes, extra directory fields do not create writable identity',async()=>{
 let data=page();const client=new AccessApi(async()=>new Response(JSON.stringify(data)));await client.incidentAssignees(org,id);
 for(const bad of [{...page(),organizationId:other},{...page(),incidentId:cat},{...page(),incidentRevision:0},page(1,[{...candidate,role:'Viewer'}]),page(1,[candidate,candidate]),{...page(),nextSkip:2}]){data=bad;await assert.rejects(client.incidentAssignees(org,id));}
 data={incident:{...item(),organizationId:other},canEdit:true,canAssign:true};await assert.rejects(client.incidentChangeContext(org,id));
});
test('gateway restricts PUT and candidate lookups to exact incident paths and bounded pagination',()=>{
 const root=`https://localhost:7443/api/organizations/${org}/incidents/${id}`;
 assert.equal(resolveRoute(new URL(root),'PUT'),'PUT');assert.equal(resolveRoute(new URL(root+'/assignment'),'PUT'),'PUT');assert.equal(resolveRoute(new URL(root+'/edit-context')),'GET');assert.equal(resolveRoute(new URL(root+'/assignees?skip=50&limit=50')),'GET');
 for(const suffix of ['?force=true','/assignment?scope=all','/assignees?includeInactive=true','/assignees?skip=1&skip=2','/assignees?limit=0','/assignees?skip=1000001','/assignees?limit=101'])assert.ok(!resolveRoute(new URL(root+suffix),'PUT'));
 assert.ok(!resolveRoute(new URL(`https://localhost:7443/api/organizations/${org}/memberships?scope=all`)));
});

test('authoritative denial clears prior comparison/base snapshots and invalidates pending lookup replies',async()=>{
 const a=api(),pending=deferred();a.incidentAssignees=()=>pending.promise;const c=controller(a);const opening=c.beginChange('assignment');await new Promise(resolve=>setImmediate(resolve));
 c.emit({latest:item(2)});a.incident=async()=>{throw{status:403};};await c.latest();pending.resolve(page());await opening;
 assert.equal(c.state.phase,'error');assert.equal(c.state.item,null);assert.equal(c.state.editBase,null);assert.equal(c.state.latest,null);assert.deepEqual(c.state.candidates,[]);
});

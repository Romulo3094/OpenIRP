import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessApi } from '../public/api.js';
import { IncidentController } from '../public/incidents.js';
import { resolveRoute } from '../server.mjs';
const o='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',i='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',assetId='cccccccc-cccc-cccc-cccc-cccccccccccc';
const item=(revision=1,status='REGISTERED')=>({id:i,organizationId:o,categoryId:id,title:'Incident',description:null,status,revision,severity:null,createdAt:'2026-10-31T12:00:00Z'});
const row=(extra={})=>({id,incidentId:i,assetId:null,reportedName:'Observed host',reportedType:'Server',reportedContext:null,reportedCriticality:null,reportedAtRevision:2,linkedAtRevision:null,createdAt:'2026-10-31T12:00:00Z',...extra});
const inv=(extra={})=>({id:assetId,organizationId:o,name:'Inventory host',kind:'Server',criticality:'High',status:'Active',revision:1,...extra});
const fields={reportedName:'Observed host',reportedType:'Server',reportedCriticality:null,reportedContext:null,reason:'Observed in logs',assetId};
const page=(items=[])=>({items,nextSkip:null});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const mock=()=>({incident:async()=>item(),incidentAssets:async()=>page([row()]),incidentChangeContext:async()=>({incident:item(),canEdit:true}),inventoryAssets:async()=>page([inv()]),changeIncidentAsset:async()=>({asset:row(),incidentRevision:2}),incidentEvents:async()=>({items:[],nextAfterRevision:null})});
function controller(a=mock(),expire=()=>{}){const c=new IncidentController(a,()=>{},expire);c.setOrganizations([{id:o},{id:other}]);c.setOrganization(o);c.emit({phase:'detail',item:item()});return c;}
test('asset gateway exposes scoped exact routes and inventory writes',()=>{
 const root=`https://localhost:7443/api/organizations/${o}`,p=root+`/incidents/${i}`;
 for(const path of [root+'/assets?skip=50&limit=50',p+'/assets'])assert.equal(resolveRoute(new URL(path)),'GET');
 assert.equal(resolveRoute(new URL(p+'/assets/reported'),'POST'),'POST');assert.equal(resolveRoute(new URL(p+'/assets/from-inventory'),'POST'),'POST');assert.equal(resolveRoute(new URL(p+`/assets/${id}/link`),'PUT'),'PUT');assert.equal(resolveRoute(new URL(p+'/state'),'PUT'),'PUT');
 for(const path of [p+'/assets?includeInactive=invalid',p+'/assets?skip=1&skip=2',p+'/assets?limit=101',p+'/assets?skip=1000001',p+'/state?force=true',p+'/assets/reported?admin=true',root+`/assets/${id}?force=true`,p+'/closure-requests/force'])assert.ok(!resolveRoute(new URL(path)));
 assert.equal(resolveRoute(new URL(root+'/assets'),'POST'),'POST'); // API authorizes the inventory mutation
});
test('asset client preserves unknown criticality, refreshes CSRF and whitelists observation fields',async()=>{
 const calls=[];const a=new AccessApi(async(path,options)=>{calls.push({path,options});return new Response(JSON.stringify(path.endsWith('/csrf')?{token:'qa'}:{asset:row(),incidentRevision:2}));});
 await a.changeIncidentAsset(o,i,1,'report',{...fields,organizationId:other,expectedRevision:99,status:'CLOSED'});
 assert.equal(calls.length,2);assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'qa');assert.deepEqual(JSON.parse(calls[1].options.body),{reason:fields.reason,expectedRevision:1,reportedName:fields.reportedName,reportedType:'Server',reportedCriticality:null,reportedContext:null});
 const n=calls.length;for(const f of [{...fields,reportedCriticality:undefined},{...fields,reportedType:'Unknown'},{...fields,reason:''}])await assert.rejects(a.changeIncidentAsset(o,i,1,'report',f));assert.equal(calls.length,n);
});
test('link and attach receipts must confirm exact inventory identity and revision',async()=>{
 let result={asset:row({assetId,linkedAtRevision:2}),incidentRevision:2};const calls=[];const a=new AccessApi(async(p,options)=>{calls.push(options);return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:result));});
 await a.changeIncidentAsset(o,i,1,'link',{...fields,association:id});assert.deepEqual(JSON.parse(calls[1].body),{reason:fields.reason,expectedRevision:1,assetId});
 result={asset:row({assetId,linkedAtRevision:2}),incidentRevision:3};await assert.rejects(a.changeIncidentAsset(o,i,1,'attach',fields));
 result={asset:row({assetId:other,linkedAtRevision:2}),incidentRevision:2};await assert.rejects(a.changeIncidentAsset(o,i,1,'attach',fields));
});
test('asset responses reject foreign incident or organization, duplicate IDs and invalid cursors',async()=>{
 let result=page([row()]);const a=new AccessApi(async()=>new Response(JSON.stringify(result)));await a.incidentAssets(o,i);
 for(const bad of [page([row({incidentId:other})]),page([row(),row()]),{...page(),nextSkip:1},page([row({reportedCriticality:'Unknown'})]),page([row({assetId,linkedAtRevision:null})])]){result=bad;await assert.rejects(a.incidentAssets(o,i));}
 result=page([inv({organizationId:other})]);await assert.rejects(a.inventoryAssets(o));
});
test('evaluation client sends only UnderEvaluation and rejects unconfirmed success',async()=>{
 let result=item(2,'UNDER_EVALUATION');let command;const a=new AccessApi(async(p,opt)=>{if(!p.endsWith('/csrf'))command=JSON.parse(opt.body);return new Response(JSON.stringify(p.endsWith('/csrf')?{token:'qa'}:result));});
 await a.changeIncidentAsset(o,i,1,'evaluate',{reason:'Begin review',targetState:'Closed'});assert.deepEqual(command,{reason:'Begin review',expectedRevision:1,targetState:'UnderEvaluation',resolution:null});
 result=item(2,'CLOSED');await assert.rejects(a.changeIncidentAsset(o,i,1,'evaluate',{reason:'Begin review'}));
});
test('asset conflict preserves original base; comparison never adopts it or retries writes',async()=>{
 const a=mock();let writes=0;a.changeIncidentAsset=async()=>{writes++;throw{status:409};};const c=controller(a);await c.openAssets();await c.beginAsset('report');await c.saveAsset(fields);assert.equal(c.state.conflict,true);a.incident=async()=>item(5);await c.assetLatest();assert.equal(c.state.latest.revision,5);assert.equal(c.state.editBase.revision,1);await c.saveAsset(fields);assert.equal(writes,1);
});
test('network and 5xx outcomes block replays without silently clearing observation mode',async()=>{
 for(const e of [new Error('timeout'),{status:500},{status:502}]){const a=mock();let writes=0;a.changeIncidentAsset=async()=>{writes++;throw e;};const c=controller(a);await c.openAssets();await c.beginAsset('report');await c.saveAsset(fields);await c.saveAsset(fields);assert.equal(writes,1);assert.equal(c.state.uncertain,true);assert.equal(c.state.assetMode,'report');}
});
test('scope switch ignores pending asset, context, inventory, comparison and write replies',async()=>{
 for(const kind of ['assets','context','inventory','latest','write']){const a=mock(),pending=deferred(),c=controller(a);let work;
 if(kind==='assets'){a.incidentAssets=()=>pending.promise;work=c.openAssets();}else{await c.openAssets();if(kind==='context'){a.incidentChangeContext=()=>pending.promise;work=c.beginAsset('report');}else if(kind==='inventory'){a.inventoryAssets=()=>pending.promise;work=c.beginAsset('attach');}else{await c.beginAsset('report');if(kind==='latest'){a.incident=()=>pending.promise;work=c.assetLatest();}else{a.changeIncidentAsset=()=>pending.promise;work=c.saveAsset(fields);}}}
 await new Promise(resolve=>setImmediate(resolve));c.setOrganization(other);pending.resolve(kind==='context'?{incident:item(),canEdit:true}:kind==='latest'?item(5):kind==='write'?{asset:row(),incidentRevision:2}:page([row()]));await work;assert.equal(c.state.organization,other);assert.equal(c.state.item,null);assert.deepEqual(c.state.assets,[]);assert.deepEqual(c.state.inventory,[]);assert.equal(c.state.editBase,null);}
});
test('read-only and terminal contexts never open a write form; evaluation is registered-only',async()=>{
 for(const ctx of [{incident:item(),canEdit:false},{incident:item(3,'CLOSED'),canEdit:false},{incident:item(3,'UNDER_EVALUATION'),canEdit:true}]){const a=mock();a.incidentChangeContext=async()=>ctx;const c=controller(a);await c.openAssets();await c.beginAsset('evaluate');assert.equal(c.state.assetMode,null);}
});
test('inactive inventory cannot be submitted and overlapping saves produce one write',async()=>{
 const a=mock(),c=controller(a);a.inventoryAssets=async()=>page([inv({status:'Retired'})]);await c.openAssets();await c.beginAsset('attach');await assert.rejects(c.saveAsset(fields));
 a.inventoryAssets=async()=>page([inv()]);await c.beginAsset('attach');const pending=deferred();let writes=0;a.changeIncidentAsset=()=>{writes++;return pending.promise;};const work=c.saveAsset(fields);await c.saveAsset(fields);await c.openAssets();await c.beginAsset('evaluate');pending.resolve({asset:row({assetId,linkedAtRevision:2}),incidentRevision:2});await work;assert.equal(writes,1);assert.equal(c.state.phase,'assets');
});
test('denied asset reads clear every private snapshot and expire only current session',async()=>{
 const a=mock();let expired=0;const c=controller(a,()=>expired++);await c.openAssets();await c.beginAsset('attach');a.incident=async()=>{throw{status:403};};await c.assetLatest();assert.equal(c.state.phase,'error');assert.equal(c.state.editBase,null);assert.deepEqual(c.state.assets,[]);assert.deepEqual(c.state.inventory,[]);
 c.emit({phase:'detail',item:item()});a.incident=async()=>{throw{status:401};};await c.openAssets();assert.equal(expired,1);
});
test('confirmed write followed by failed detail read cannot be replayed',async()=>{
 const a=mock();let writes=0;const c=controller(a);await c.openAssets();await c.beginAsset('report');a.changeIncidentAsset=async()=>{writes++;return{asset:row(),incidentRevision:2};};a.incident=async()=>{throw{status:503};};await c.saveAsset(fields);await c.saveAsset(fields);assert.equal(writes,1);assert.equal(c.state.phase,'error');assert.equal(c.state.assetMode,null);assert.equal(c.state.uncertain,false);
});

test('switching away from pending inventory resets its flags and ignores the old reply',async()=>{
 const a=mock(),pending=deferred(),c=controller(a);await c.openAssets();a.inventoryAssets=()=>pending.promise;const work=c.beginAsset('attach');await new Promise(resolve=>setImmediate(resolve));assert.equal(c.state.inventoryLoading,true);await c.beginAsset('report');assert.equal(c.state.inventoryLoading,false);assert.equal(c.state.inventoryError,null);pending.resolve(page([inv()]));await work;assert.equal(c.state.assetMode,'report');assert.deepEqual(c.state.inventory,[]);
});

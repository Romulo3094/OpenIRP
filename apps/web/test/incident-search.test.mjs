import test from 'node:test';
import assert from 'node:assert/strict';
import {validSearchParams,searchIncidents} from '../public/incident-search.js';
import {resolveRoute} from '../server.mjs';
const org='11111111-1111-1111-1111-111111111111';
test('search uses complete bounded filters and rejects unknown or duplicated input',()=>{
 for(const query of ['status=IN_RESPONSE&mine=true&sort=urgent','severity=Pending&text=%25_','from=2026-01-01T00:00:00Z&to=2026-12-31T23:59:59Z'])assert.equal(validSearchParams(new URLSearchParams(query)),true);
 for(const query of ['text=a&text=b','force=true','mine=yes','skip=-1','limit=101','sort=sql','from=2026-12-31T00:00:00Z&to=2026-01-01T00:00:00Z'])assert.equal(validSearchParams(new URLSearchParams(query)),false);
 assert.equal(resolveRoute(new URL(`https://localhost/api/organizations/${org}/incidents/search?mine=true`)),'GET');
 assert.equal(resolveRoute(new URL(`https://localhost/api/organizations/${org}/incidents/search?includeAllTenants=true`)),null);
});
test('search validates organization, counts and duplicate rows before rendering',async()=>{
 const page={organizationId:org,items:[],nextSkip:null,totals:{count:75,open:60,urgent:2,pending:20}};
 assert.equal((await searchIncidents({request:async()=>page},org)).totals.count,75);
 await assert.rejects(searchIncidents({request:async()=>({...page,organizationId:'22222222-2222-2222-2222-222222222222'})},org));
 await assert.rejects(searchIncidents({request:async()=>({...page,totals:{...page.totals,urgent:61}})},org));
});

test('search forwards the selected size and validates continuation using that size',async()=>{
 const rows=Array.from({length:5},(_,i)=>({id:`aaaaaaaa-aaaa-aaaa-aaaa-${String(i).padStart(12,'0')}`,organizationId:org,title:`Caso ${i}`,status:'REGISTERED',severity:null,createdAt:'2026-12-09T12:00:00Z'}));
 const paths=[];let response={organizationId:org,items:rows,nextSkip:10,totals:{count:20,open:20,urgent:0,pending:20}};
 const api={request:async path=>{paths.push(path);return response;}};
 await searchIncidents(api,org,5,{limit:5,text:'Caso'});
 const params=new URL(paths[0],'https://localhost').searchParams;
 assert.equal(params.get('limit'),'5');assert.equal(params.get('skip'),'5');assert.equal(params.get('text'),'Caso');
 response={...response,nextSkip:55};await assert.rejects(searchIncidents(api,org,5,{limit:5}));
 response={...response,nextSkip:10,items:rows.slice(0,4)};await assert.rejects(searchIncidents(api,org,5,{limit:5}));
 response={...response,nextSkip:null,items:[...rows,{...rows[0],id:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'}]};await assert.rejects(searchIncidents(api,org,5,{limit:5}));
});

test('search accepts supported page sizes and rejects invalid sizes before sending requests',async()=>{
 const paths=[];const api={request:async path=>{paths.push(path);return {organizationId:org,items:[],nextSkip:null,totals:{count:0,open:0,urgent:0,pending:0}};}};
 for(const limit of [5,10,25,50,100]){await searchIncidents(api,org,0,{limit});assert.equal(new URL(paths.at(-1),'https://localhost').searchParams.get('limit'),String(limit));}
 const count=paths.length;for(const limit of [0,-1,101,1.5,'10',NaN])await assert.rejects(searchIncidents(api,org,0,{limit}));
 assert.equal(paths.length,count);
});

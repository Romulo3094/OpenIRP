import test from 'node:test';
import assert from 'node:assert/strict';
import { HomeController, summarize } from '../public/home.js';
import { AccessApi } from '../public/api.js';
import { resolveRoute } from '../server.mjs';

const orgA = '11111111-1111-1111-1111-111111111111';
const orgB = '22222222-2222-2222-2222-222222222222';
const item = (organizationId = orgA, overrides = {}) => ({ id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', organizationId, title: 'Test', status: 'REGISTERED', severity: null, createdAt: '2026-10-23T10:00:00Z', ...overrides });
const deferred = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return {promise,resolve,reject}; };

test('tenant switch clears previous content and ignores late success from old tenant', async () => {
  const a = deferred(), b = deferred(); const frames=[];
  const home = new HomeController({ incidents: org => org === orgA ? a.promise : b.promise }, s => frames.push(s), () => assert.fail('Unexpected expiry'));
  home.setOrganizations([{id:orgA},{id:orgB}]);
  const first = home.select(orgA); const second = home.select(orgB);
  assert.equal(home.state.organization, orgB); assert.deepEqual(home.state.items, []);
  b.resolve({items:[item(orgB)],nextSkip:null}); await second;
  a.resolve({items:[item(orgA)],nextSkip:50}); await first;
  assert.equal(home.state.items[0].organizationId, orgB); assert.equal(home.state.nextSkip, null);
  assert.equal(frames.at(-1).organization, orgB);
});
test('stale 401 cannot terminate newer session or tenant; current 401 does', async () => {
  const a=deferred(), b=deferred(); let expired=0;
  const home=new HomeController({incidents:org=>org===orgA?a.promise:b.promise},()=>{},()=>expired++);
  home.setOrganizations([{id:orgA},{id:orgB}]);
  const first=home.select(orgA), second=home.select(orgB);
  a.reject({status:401}); await first; assert.equal(expired,0);
  b.reject({status:401}); await second; assert.equal(expired,1); assert.deepEqual(home.state.items,[]);
});
test('logout and membership revocation invalidate in-flight data', async () => {
  for (const revoke of [false,true]) {
    const pending=deferred(); const home=new HomeController({incidents:()=>pending.promise},()=>{},()=>{});
    home.setOrganizations([{id:orgA}]); const request=home.select(orgA);
    if (revoke) home.setOrganizations([]); else home.clear();
    pending.resolve({items:[item()],nextSkip:null}); await request;
    assert.equal(home.state.organization,''); assert.deepEqual(home.state.items,[]);
    await assert.rejects(home.select(orgB));
  }
});
test('errors clear previous page and totals distinguish closed incidents and unclassified severity', async () => {
  assert.deepEqual(summarize([item(),item(orgA,{severity:'Critical',status:'CLOSED'}),item(orgA,{severity:'High',status:'IN_RESPONSE'}),item(orgA,{severity:'Low',status:'RESOLVED'})]),{count:4,open:3,urgent:1,pending:1});
  let fail=false;
  const home=new HomeController({incidents:async()=>{if(fail)throw {status:403};return {items:[item()],nextSkip:50};}},()=>{},()=>{});
  home.setOrganizations([{id:orgA}]); await home.select(orgA); assert.equal(home.state.items.length,1);
  fail=true; await home.page(50); assert.equal(home.state.phase,'error'); assert.deepEqual(home.state.items,[]); assert.equal(home.state.nextSkip,null);
});
test('client bounds queries, validates tenant of every row and forwards explicit pagination', async () => {
  let response={items:[item()],nextSkip:50}; const paths=[];
  const api=new AccessApi(async path=>{paths.push(path);return new Response(JSON.stringify(response));});
  await api.incidents(orgA); assert.equal(paths[0],`/api/organizations/${orgA}/incidents?skip=0&limit=50`);
  for (const bad of ['../users','',orgA+'/events']) await assert.rejects(api.incidents(bad));
  assert.equal(paths.length,1);
  response={items:[item(orgB)],nextSkip:null}; await assert.rejects(api.incidents(orgA));
  response={items:[],nextSkip:0}; await assert.rejects(api.incidents(orgA));
  response={items:[],nextSkip:null}; assert.deepEqual(await api.incidents(orgA),response);
});
test('gateway retains read pagination and rejects ambiguous queries', () => {
  const root=`https://localhost:7443/api/organizations/${orgA}/incidents`;
  assert.equal(resolveRoute(new URL(root+'?skip=50&limit=50')),'GET');
  for (const query of ['?skip=-1','?limit=101','?skip=1&skip=2','?limit=0','?skip=1e2','?skip=1000001','?redirect=http://evil.test']) assert.equal(resolveRoute(new URL(root+query)),null);
  assert.equal(resolveRoute(new URL(root+'/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')),'GET');
  assert.equal(resolveRoute(new URL('https://localhost:7443/api/auth/csrf?skip=0')),null);
});

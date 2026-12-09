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

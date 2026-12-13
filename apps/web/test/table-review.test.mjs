import test from 'node:test';
import assert from 'node:assert/strict';
import {IncidentController} from '../public/incidents.js';
import {validateMaintenancePage} from '../public/maintenance.js';
import {tablePageSummary} from '../public/home.js';
import {reportHtml} from '../public/incident-report.js';

const org='11111111-1111-1111-1111-111111111111';
const other='22222222-2222-2222-2222-222222222222';
const row=n=>({id:`aaaaaaaa-aaaa-aaaa-aaaa-${String(n).padStart(12,'0')}`,organizationId:org,name:`Activo ${n}`,revision:1});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};

test('incident list forwards its selected size, returns to page one and clears preferences on logout',async()=>{
 const calls=[];const api={incidents:async(...args)=>{calls.push(args);return {items:[],nextSkip:null};}};
 const c=new IncidentController(api,()=>{},()=>{});c.setOrganizations([{id:org}]);c.setOrganization(org);
 await c.list();assert.deepEqual(calls.at(-1),[org,0,5]);
 await c.list(5);await c.setListPageSize(25);assert.deepEqual(calls.at(-1),[org,0,25]);assert.equal(c.state.skip,0);
 await c.list(25);assert.deepEqual(calls.at(-1),[org,25,25]);
 for(const invalid of [0,1,6,'25',101,NaN])await assert.rejects(c.setListPageSize(invalid));
 c.clear();assert.equal(c.listLimit,5);
});

test('a late list page cannot replace the newer size or another tenant',async()=>{
 const old=deferred();const api={incidents:(_org,_skip,limit)=>limit===5?old.promise:Promise.resolve({items:[row(2)],nextSkip:null})};
 const c=new IncidentController(api,()=>{},()=>{});c.setOrganizations([{id:org},{id:other}]);c.setOrganization(org);
 const loading=c.list();await c.setListPageSize(10);old.resolve({items:[row(1)],nextSkip:5});await loading;
 assert.equal(c.state.items[0].id,row(2).id);assert.equal(c.listLimit,10);
 c.setOrganization(other);assert.deepEqual(c.state.items,[]);
});

test('all four maintenance table variants validate their selected page size and continuation',()=>{
 for(const kind of ['assets','capabilities','incident-categories','capabilities-catalog']){
  const page={items:Array.from({length:5},(_,i)=>row(i)),nextSkip:10};
  assert.equal(validateMaintenancePage(page,kind,org,5,5),page);
  for(const bad of [{...page,nextSkip:55},{...page,items:page.items.slice(0,4)},{...page,items:[...page.items,row(10)]}])assert.throws(()=>validateMaintenancePage(bad,kind,org,5,5));
  assert.deepEqual(validateMaintenancePage({items:[],nextSkip:null},kind,org,0,100).items,[]);
 }
 assert.throws(()=>validateMaintenancePage({items:[{...row(1),organizationId:other}],nextSkip:null},'assets',org,0,5));
});

test('page descriptions distinguish known totals, bounded pages and empty responses',()=>{
 assert.equal(tablePageSummary(5,5,1,6),'Página 2 de 2 · Registros 6–6 de 6');
 assert.equal(tablePageSummary(25,25,9),'Página 2 · Registros 26–34');
 assert.equal(tablePageSummary(0,5,0,0),'Página 1 de 1 · Sin registros en esta página');
});

test('all four printable tables have captions, scoped headers, empty states and no executable data',()=>{
 const report={incident:{title:'<img src=x onerror=alert(1)>',status:'REGISTERED',severity:null},organization:'QA',revision:1,generatedAt:'2026-12-09T00:00:00Z',history:[],evidence:[],executions:[],closureBlockers:[],riskAcceptanceCurrent:false};
 const html=reportHtml(report);
 assert.equal((html.match(/<table>/g)??[]).length,4);assert.equal((html.match(/<caption>/g)??[]).length,4);
 assert.equal((html.match(/role="region"/g)??[]).length,4);assert.equal((html.match(/Sin registros en esta sección\./g)??[]).length,3);
 assert.ok(html.includes('table-header-group'));assert.ok(html.includes('min-width:0'));assert.ok(html.includes('tabindex="0"'));
 assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img'));assert.ok(!html.includes('<script'));
});

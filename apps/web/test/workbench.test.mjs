import test from 'node:test';
import assert from 'node:assert/strict';
import { statusTone, incidentSteps, phaseKey } from '../public/workbench.js';
import { shouldRenew } from '../public/session-activity.js';
import { maintenancePath, validateMaintenancePage } from '../public/maintenance.js';
import { draftPath } from '../public/playbook-drafts.js';
import { resolveRoute } from '../server.mjs';
import { IncidentImpactView } from '../public/incident-impact-view.js';
const org='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222';
test('status vocabulary distinguishes completion, omission, cancellation, blockage and review',()=>{
 for(const [value,tone] of Object.entries({COMPLETED:'success',SKIPPED:'omitted',CANCELLED:'muted',BLOCKED:'danger',IN_PROGRESS:'active',PENDING:'pending',IN_REVIEW:'review'}))assert.equal(statusTone(value),tone);
 assert.equal(statusTone('Nuevo valor futuro'),'unknown');
});
test('ordered journey preserves partial assessments and never treats a visit as completion',()=>{
 const steps=incidentSteps({id,status:'IN_RESPONSE',severity:null,isImpactAssessmentComplete:false});
 assert.equal(steps.length,13);assert.equal(steps[3][3],'Pendiente');assert.equal(steps[6][3],'Pendiente');assert.equal(steps[2][3],'Por revisar');assert.equal(steps[9][3],'Opcional');assert.equal(phaseKey('saving-impact'),'impact');
});
test('only recent actual activity in a visible tab can renew a session',()=>{
 const state={now:100000,lastActivity:90000,lastRenewal:10000,visible:true};
 assert.equal(shouldRenew(state),true);assert.equal(shouldRenew({...state,lastActivity:0}),false);assert.equal(shouldRenew({...state,visible:false}),false);assert.equal(shouldRenew({...state,lastRenewal:95000}),false);assert.equal(shouldRenew({...state,now:200000}),false);
});
test('maintenance validates tenant boundaries, pagination and explicit public scope',()=>{
 assert.equal(maintenancePath('assets',org),'/api/organizations/'+org+'/assets');assert.throws(()=>maintenancePath('assets','platform'));assert.equal(draftPath('platform'),'/api/platform/playbooks');
 assert.throws(()=>validateMaintenancePage({items:[{id,name:'Other',organizationId:id,revision:1}],nextSkip:null},'assets',org,0));
 assert.throws(()=>validateMaintenancePage({items:[],nextSkip:50},'assets',org,0));
});
test('new maintainer and activity routes remain exact and reject bypass queries',()=>{
 const route=(p,m)=>resolveRoute(new URL(p,'https://localhost'),m);
 assert.equal(route('/api/auth/session'),'GET');assert.equal(route('/api/auth/session/activity','POST'),'POST');assert.equal(route('/api/auth/session/activity?force=1','POST'),null);
 assert.equal(route('/api/catalogs/capabilities?includeInactive=true'),'GET');assert.equal(route('/api/catalogs/capabilities','POST'),'POST');assert.equal(route('/api/catalogs/capabilities?force=true','POST'),null);
 assert.equal(route('/api/organizations/'+org+'/capabilities/'+id,'PUT'),'PUT');assert.equal(route('/api/organizations/'+org+'/assets','POST'),'POST');
 assert.equal(route('/api/users/'+id+'/status','PATCH'),'PATCH');assert.equal(route('/api/platform/playbooks','POST'),'POST');assert.equal(route('/api/platform/playbooks?limit=101'),null);
 assert.equal(route('/api/platform/playbooks/'+id+'/draft?force=true','PUT'),null);
});
test('CIA can ratify unchanged known or unknown dimensions with a meaningful reason',async()=>{
 const original=globalThis.document;const fields=new Map();
 const element=id=>fields.get(id)??(()=>{const el={value:'',textContent:'',addEventListener(){},setAttribute(){},removeAttribute(){},focus(){}};fields.set(id,el);return el;})();
 globalThis.document={getElementById:element};
 try{let saved;const view={state:{phase:'impact',impactEditing:true,conflict:false,uncertain:false,editBase:{confidentialityImpact:'Low',integrityImpact:null,availabilityImpact:'None'}},controller:{saveImpact:async x=>saved=x}};
 const form=new IncidentImpactView(view);element('cia-confidentialityImpact').value='Low';element('cia-integrityImpact').value='unknown';element('cia-availabilityImpact').value='None';element('cia-reason').value='Se verificó nuevamente y se mantienen los niveles.';
 await form.submit();assert.equal(saved.confidentialityImpact,'Low');assert.equal(saved.integrityImpact,null);assert.equal(saved.availabilityImpact,'None');
 saved=null;element('cia-reason').value='   ';await form.submit();assert.equal(saved,null);assert.match(element('impact-validation').textContent,/motivo/);
 }finally{globalThis.document=original;}
});

test('task suggestion respects order and never considers an omission proof of a completed predecessor',async()=>{
 const {recommendedTaskId}=await import('../public/workbench.js');
 const run={tasks:[{id:'b',position:20,status:'PENDING'},{id:'a',position:10,status:'PENDING'}],dependencies:[{predecessorTaskId:'a',successorTaskId:'b'}]};
 assert.equal(recommendedTaskId(run),'a');run.tasks[1].status='COMPLETED';assert.equal(recommendedTaskId(run),'b');
 run.tasks[1].status='SKIPPED';assert.equal(recommendedTaskId({...run,tasks:[...run.tasks,{id:'c',position:30,status:'PENDING'}]}),'c');
});

test('recovery is limited to the same authenticated identity, organization and incident route',async()=>{
 const {canRecoverDraft}=await import('../public/session-activity.js');
 const row={owner:'user/org',hash:'#incident/org/one'};
 assert.equal(canRecoverDraft(row,'user/org','#incident/org/one'),true);
 assert.equal(canRecoverDraft(row,null,'#incident/org/one'),false);
 assert.equal(canRecoverDraft(row,'other/org','#incident/org/one'),false);
 assert.equal(canRecoverDraft(row,'user/other','#incident/org/one'),false);
 assert.equal(canRecoverDraft(row,'user/org','#incident/org/two'),false);
});

test('maintainer receipts reject wrong revisions, fields and tenant instead of inventing success',async()=>{
 const {confirmMaintenanceReceipt}=await import('../public/maintenance.js');
 const body={name:'Server',kind:'Server',criticality:'Low',description:null};
 const result={id,organizationId:org,...body,status:'Active',revision:1};
 assert.doesNotThrow(()=>confirmMaintenanceReceipt(result,'assets',body,null,org));
 assert.throws(()=>confirmMaintenanceReceipt({...result,revision:2},'assets',body,null,org));
 assert.throws(()=>confirmMaintenanceReceipt({...result,organizationId:id},'assets',body,null,org));
 assert.throws(()=>confirmMaintenanceReceipt({...result,name:'Other'},'assets',body,null,org));
 assert.doesNotThrow(()=>confirmMaintenanceReceipt(null,'accounts',{},null,null));
});
test('context assessment also permits an explicit ratification without fabricated changes',async()=>{
 const {IncidentContextView}=await import('../public/incident-context-view.js');
 const original=globalThis.document;const map=new Map();const el=id=>{if(!map.has(id))map.set(id,{value:'',addEventListener(){},setAttribute(){},focus(){},removeAttribute(){}});return map.get(id);};globalThis.document={getElementById:el};
 try{let saved;const view={state:{phase:'context',contextEditing:true,editBase:{scope:null,operationalImpact:null}},controller:{saveContext:async value=>saved=value}};const form=new IncidentContextView(view);
 el('ctx-scope').value='unknown';el('ctx-operationalImpact').value='unknown';el('ctx-reason').value='Se confirma que siguen pendientes los datos.';await form.submit();assert.equal(saved.scope,null);assert.equal(saved.operationalImpact,null);
 }finally{globalThis.document=original;}
});

test('logout waits for a pending renewal before signing out and suppresses new renewals',async()=>{
 const {SessionActivity}=await import('../public/session-activity.js');
 const state={pending:true,paused:false};const stopped=SessionActivity.prototype.pause.call(state);assert.equal(state.paused,true);
 setTimeout(()=>state.pending=false,20);await stopped;assert.equal(state.pending,false);
 let calls=0;await SessionActivity.prototype.renew.call({identity:'user/org',paused:true,api:{jsonCommand:()=>calls++}},true);assert.equal(calls,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { IncidentController } from '../public/incidents.js';
const org='11111111-1111-4111-8111-111111111111';
const id='22222222-2222-4222-8222-222222222222';
for(const [section,name] of [['impact','Impact'],['context','Context'],['criticality','Criticality'],['severity','Severity']]){
 test(`saving ${section} keeps its section and confirmed snapshot, ignoring an older comparison`,async()=>{
  let resolve;const oldComparison=new Promise(done=>resolve=done);let writes=0,notified=0;
  const initial={organizationId:org,id,revision:3,status:'REGISTERED'};
  const receipt={...initial,revision:4,severity:'High'};
  const api={incident:async()=>{throw new Error('Unexpected detail reload');},['incident'+name]:()=>oldComparison,
   ['assessIncident'+name]:async()=>{writes++;return receipt;}};
  const rendered=[];const c=new IncidentController(api,s=>rendered.push(s.phase),()=>{},value=>{assert.equal(value,receipt);notified++;});
  c.setOrganizations([{id:org}]);c.setOrganization(org);
  c.emit({phase:section,item:initial,editBase:initial,[section+'Editing']:true});
  const comparison=c[section+'Latest']();
  await c['save'+name]({reason:'QA'});
  assert.equal(c.state.phase,section);assert.equal(c.state.item,receipt);
  assert.equal(c.state[section+'Editing'],false);assert.equal(c.state.editBase,null);
  assert.match(c.state.savedMessage,/guardada/);assert.equal(notified,1);
  resolve(initial);await comparison;assert.equal(c.state.latest,null);assert.equal(c.state.latestLoading,false);
  await c['save'+name]({reason:'QA'});assert.equal(writes,1);
  assert.ok(!rendered.includes('detail'));
 });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { nextIncidentAction, filterVisiblePage, parseIncidentLink, markCurrentSection } from '../public/ux.js';
import { aiMethods } from '../public/incident-ai.js';
const id=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');
test('navigation suggests missing assessments and never mutates closed incidents',()=>{
 assert.equal(nextIncidentAction({status:'REGISTERED'}).target,'detail-assets');
 assert.equal(nextIncidentAction({status:'CLOSED'}).target,'detail-closure');
 assert.equal(nextIncidentAction({status:'RESOLVED'}).target,'detail-workflow');
 assert.equal(nextIncidentAction({status:'IN_RESPONSE',isImpactAssessmentComplete:true,isContextAssessmentComplete:true,isCriticalityAssessmentComplete:true}).target,'detail-executions');
});
test('page filter handles case and state without inventing missing rows',()=>{
 const rows=[{title:'Correo sospechoso',status:'REGISTERED'},{title:'Servidor',status:'CLOSED'}];
 assert.deepEqual(filterVisiblePage(rows,'CORREO'),[rows[0]]);
 assert.deepEqual(filterVisiblePage(rows,'','CLOSED'),[rows[1]]);
 assert.deepEqual(filterVisiblePage(rows,'otra página'),[]);
});
function fixture(detailError=false, late=false){
 const item={organizationId:id(1),id:id(2),revision:4};
 const context={kind:'SUMMARIZE_INCIDENT',incidentId:item.id,incidentRevision:4,contextToken:'summary-current',input:{schemaVersion:'test'}};
 const row={id:id(3),incidentId:item.id,incidentRevision:4,kind:context.kind,contextToken:context.contextToken,outcome:'VALID',isCurrent:true,model:'local',durationMs:1,occurredAt:'2026-11-20T12:00:00Z',authorizesExecution:false,authorizesClosure:false,manualOperationAvailable:true,summary:{overview:'Resumen',cautions:[],unknowns:[]}};
 const calls=[];let release;const gate=new Promise(resolve=>release=resolve);
 const controller={generation:1,state:{phase:'ai',item,ai:{mode:'summary',runId:null,taskId:null,context}},
 current(g){return this.generation===g;},emit(v){Object.assign(this.state,v);},aiFailure:aiMethods.aiFailure,
 api:{async jsonCommand(path){calls.push(['POST',path]);return row;},async request(path){calls.push(['GET',path]);if(path.endsWith('/'+id(3))){if(late)await gate;if(detailError)throw Object.assign(new Error('offline'),{status:503});return {...row,reviewContext:{incidentRevision:4,contextToken:'risk-current',canAccept:true,canReject:true}};}return {items:[row],nextSkip:null};}}};
 return {controller,calls,release};
}
test('confirmed generation hydrates authoritative detail before enabling a human review',async()=>{
 const {controller,calls}=fixture();await aiMethods.saveAi.call(controller,'generate','Motivo');
 assert.equal(controller.state.ai.selected.reviewContext.canAccept,true);
 assert.equal(controller.state.ai.busy,false);assert.equal(calls.filter(c=>c[0]==='POST').length,1);
 assert.equal(calls.filter(c=>c[0]==='GET').length,2);
});
test('detail failure preserves confirmed receipt and blocks retransmission',async()=>{
 const {controller,calls}=fixture(true);await aiMethods.saveAi.call(controller,'generate','Motivo');
 assert.equal(controller.state.ai.selected.outcome,'VALID');assert.equal(controller.state.ai.blocked,true);
 await aiMethods.saveAi.call(controller,'generate','Motivo');assert.equal(calls.filter(c=>c[0]==='POST').length,1);
});
test('a delayed detail from the previous organization cannot revive its assessment',async()=>{
 const {controller,release}=fixture(false,true);const pending=aiMethods.saveAi.call(controller,'generate','Motivo');
 await new Promise(resolve=>setImmediate(resolve));controller.generation++;controller.state={phase:'list',organization:id(9)};
 release();await pending;assert.equal(controller.state.phase,'list');assert.equal(controller.state.ai,undefined);
});

test('incident links accept only scoped identifiers and never commands or external URLs',()=>{
 assert.deepEqual(parseIncidentLink('#incident/'+id(1)+'/'+id(2)),{organization:id(1),incident:id(2)});
 for(const hash of ['https://example.test','#incident/'+id(1)+'/'+id(2)+'/close','#incident/other/1','#home-view'])assert.equal(parseIncidentLink(hash),null);
});

test('draft validation identifies the exact invalid step and reveals the matching field',async()=>{
 const {validateDraftContent}=await import('../public/playbook-drafts.js');
 const content={title:'Guía',categoryId:id(1),objective:'Objetivo',instructions:'Instrucciones',steps:[{code:'VERIFY',position:1,phase:'Análisis',instructions:'Validar',isRequired:true,requiresApproval:false,requiresEvidence:false},{code:'REVIEW',position:0,phase:'Revisión',instructions:'Revisar',isRequired:true,requiresApproval:false,requiresEvidence:false}],dependencies:[],requirements:[]};
 assert.throws(()=>validateDraftContent(content),error=>error.section==='steps'&&error.rowIndex===1&&error.field==='position');
 content.steps[1].position=2;content.steps[1].code='VERIFY';
 assert.throws(()=>validateDraftContent(content),error=>error.section==='steps'&&error.rowIndex===1&&error.field==='code');
 content.steps[1].code='REVIEW';assert.equal(validateDraftContent(content).steps.length,2);
});

test('secondary navigation tracks each assessment and clears the previous selection',()=>{
 const sections=['assets','capabilities','impact','context','criticality','severity'];
 const items=sections.map(section=>({dataset:{section},attributes:new Map(),setAttribute(key,value){this.attributes.set(key,value);},removeAttribute(key){this.attributes.delete(key);}}));
 for(const section of sections){
   for(const phase of [section,'loading-'+section,'saving-'+section,...(section==='capabilities'?['saving-capability']:[])]){
     markCurrentSection(items,phase);
     assert.deepEqual(items.filter(item=>item.attributes.get('aria-current')==='page').map(item=>item.dataset.section),[section]);
   }
 }
 markCurrentSection(items,'detail');assert.ok(items.every(item=>!item.attributes.has('aria-current')));
});
test('closure subsection highlighting is independent of assessment navigation',()=>{
 const items=['workflow','risk','closure'].map(section=>({dataset:{section},value:null,setAttribute(key,value){this.value=value;},removeAttribute(){this.value=null;}}));
 markCurrentSection(items,'risk');assert.deepEqual(items.map(item=>item.value),[null,'page',null]);
 markCurrentSection(items,'closure');assert.deepEqual(items.map(item=>item.value),[null,null,'page']);
});

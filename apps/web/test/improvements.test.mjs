import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePlaybookContent,incidentChanges} from '../public/change-comparison.js';
import {parseAccessLink} from '../public/account-access.js';
import {reportHtml,validateIncidentReport} from '../public/incident-report.js';
import {validateJourney} from '../public/workbench.js';
import {resolveRoute} from '../server.mjs';
const id=n=>`${n}${n}${n}${n}${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}`;
test('comparison covers controls, dependency and capability changes without confusing unknown and none',()=>{
 const content={title:'Original',categoryId:id(1),objective:'Objetivo',instructions:'Manual',steps:[{code:'A',position:1,phase:'DETECT',instructions:'Revisar',isRequired:true,requiresApproval:false,requiresEvidence:true}],dependencies:[],requirements:[]};
 assert.deepEqual(comparePlaybookContent(content,structuredClone(content)),[]);
 const after=structuredClone(content);after.steps[0].requiresApproval=true;after.dependencies=[{predecessorCode:'A',successorCode:'B'}];after.requirements=[{capabilityId:id(3),stepCode:'A',level:'Required'}];
 const diff=comparePlaybookContent(content,after);assert.equal(diff.length,3);assert.ok(diff.some(d=>d.label.includes('Requiere aprobación')&&d.after===true));
 const changes=incidentChanges({revision:1,availabilityImpact:null},{revision:2,availabilityImpact:'None'});assert.equal(changes[0].before,null);assert.equal(changes[0].after,'None');assert.deepEqual(incidentChanges({revision:1},{revision:3,status:'CLOSED'}),[]);
});
test('access tokens are bounded fragments and public commands never become a registration endpoint',()=>{
 assert.equal(parseAccessLink(`#invite/${id(1)}/${'a'.repeat(43)}`).kind,'invite');assert.equal(parseAccessLink(`#reset/${id(1)}/${'a'.repeat(200)}`).kind,'reset');
 for(const hash of [`#invite/${id(1)}/x`,`#reset/${id(1)}/a?redirect=evil`,`#register/${id(1)}/abc`])assert.equal(parseAccessLink(hash),null);
 assert.equal(resolveRoute(new URL('https://localhost/api/access/register')),undefined);
 assert.equal(resolveRoute(new URL('https://localhost/api/access/recover')),'POST');
 assert.equal(resolveRoute(new URL('https://localhost/api/access/recover?force=true')),null);
});
test('report escapes executable content and refuses stale, cross-tenant or restricted responses',()=>{
 const item={id:id(2),organizationId:id(1),revision:4,title:'<script>alert(1)</script>',status:'REGISTERED',severity:null};
 const report={schemaVersion:'openirp-incident-report-v1',scope:'AUTHORIZED_METADATA_NO_FILE_BYTES_NO_AI_ORIGINALS',organizationId:id(1),incidentId:id(2),revision:4,generatedAt:'2026-12-08T00:00:00Z',organization:'PYME',incident:item,history:[],historyTruncated:false,evidence:[],evidenceTruncated:false,executions:[],executionsTruncated:false,closureBlockers:[],riskAcceptanceCurrent:false,certifiesClosure:false};
 assert.equal(validateIncidentReport(report,item,'Viewer'),report);assert.ok(reportHtml(report).includes('&lt;script&gt;'));assert.ok(!reportHtml(report).includes('<script>'));
 assert.throws(()=>validateIncidentReport({...report,revision:3},item,'Viewer'));
 assert.throws(()=>validateIncidentReport({...report,evidence:[{id:id(3),title:'Secreto',classification:'RESTRICTED'}]},item,'Viewer'));
 assert.throws(()=>validateJourney({organizationId:id(3),incidentId:id(2),revision:4,checkedAt:report.generatedAt,stages:{}},item));
});

test('server field feedback keeps recognized paths and never displays server text',async()=>{
 const {draftValidationIssues}=await import('../public/diagnostic-messages.js');
 const issues=draftValidationIssues({'Content.Steps[2].Instructions':['<script>bad</script>'],'$.content.requirements[1].Level':['unknown'],'Content.Title':['bad'],'Steps[9999].Code':['bad'],'constructor':['bad']});
 assert.equal(issues.length,3);assert.equal(issues[0].rowIndex,2);assert.equal(issues[1].field,'level');assert.equal(issues[2].field,'title');assert.ok(issues.every(i=>!i.message.includes('<script>')));
});
test('dangling dependencies and requirements identify their editor row',async()=>{
 const {validateDraftContent}=await import('../public/playbook-drafts.js');
 const base={title:'Prueba',objective:'Objetivo',instructions:'Instrucción',categoryId:'11111111-1111-4111-8111-111111111111',steps:[],dependencies:[{predecessorCode:'ABSENT',successorCode:'OTHER'}],requirements:[]};
 assert.throws(()=>validateDraftContent(structuredClone(base)),e=>e.section==='dependencies'&&e.rowIndex===0&&e.field==='predecessorCode');
 base.dependencies=[];base.requirements=[{capabilityId:'invalid',level:'Required',stepCode:null}];assert.throws(()=>validateDraftContent(base),e=>e.section==='requirements'&&e.field==='capabilityId');
});

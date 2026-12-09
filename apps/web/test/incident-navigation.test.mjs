import test from 'node:test';
import assert from 'node:assert/strict';
import {parseJourneyLink,journeyLink,JourneyHistory} from '../public/incident-navigation.js';
const org='11111111-1111-1111-1111-111111111111',incident='22222222-2222-2222-2222-222222222222',run='33333333-3333-3333-3333-333333333333',task='44444444-4444-4444-4444-444444444444';
test('journey links restore specific stages and tasks while rejecting commands and invalid IDs',()=>{
 const route={organization:org,incident,stage:'executions',execution:run,task};assert.deepEqual(parseJourneyLink(journeyLink(route)),route);
 assert.deepEqual(parseJourneyLink(`#incident/${org}/${incident}`),{organization:org,incident});
 for(const hash of [`#incident/${org}/${incident}/close-now`,`#incident/${org}/${incident}/impact/run/${run}/task/${task}`,`#incident/${org}/${incident}/impact?force=true`])assert.equal(parseJourneyLink(hash),null);
});
test('history records navigation and preserves the current route when unsaved work blocks a return',async()=>{
 const location={hash:'',pathname:'/'},calls=[];const history={pushState(_a,_b,url){calls.push(url);location.hash=url.startsWith('#')?url:'';}};
 const nav=new JourneyHistory({location,history,apply:async()=>false});nav.update({organization:org,incident,stage:'impact'});const before=location.hash;
 location.hash=journeyLink({organization:org,incident,stage:'context'});assert.equal(await nav.navigate(parseJourneyLink(location.hash)),false);assert.equal(location.hash,before);
 nav.apply=async()=>true;assert.equal(await nav.navigate(null),true);assert.equal(calls.length,2);
});

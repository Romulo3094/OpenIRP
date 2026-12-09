import {isUuid} from './home.js';
export const stageTargets={detail:null,assets:'detail-assets',capabilities:'detail-capabilities',impact:'detail-impact',context:'detail-context',criticality:'detail-criticality',severity:'detail-severity-open',executions:'detail-executions',evidence:'detail-evidence',ai:'detail-ai-summary',proposal:'detail-ai-proposal',workflow:'detail-workflow',risk:'detail-risk',closure:'detail-closure'};
export function parseJourneyLink(hash){
 const parts=hash.split('/');if(parts[0]!=='#incident'||!isUuid(parts[1])||!isUuid(parts[2])||![3,4,8].includes(parts.length))return null;
 const route={organization:parts[1],incident:parts[2]};
 if(parts.length>3){if(!Object.hasOwn(stageTargets,parts[3]))return null;route.stage=parts[3];}
 if(parts.length===8){if(route.stage!=='executions'||parts[4]!=='run'||!isUuid(parts[5])||parts[6]!=='task'||!isUuid(parts[7]))return null;route.execution=parts[5];route.task=parts[7];}
 return route;
}
export function journeyLink(route){
 const base=`#incident/${route.organization}/${route.incident}/${route.stage??'detail'}`;
 const link=route.task?`${base}/run/${route.execution}/task/${route.task}`:base;if(!parseJourneyLink(link))throw new Error('Enlace inválido.');return link;
}
export class JourneyHistory{
 constructor({history,location,apply}){this.history=history;this.location=location;this.apply=apply;this.applying=false;this.last=location.hash;this.serial=Promise.resolve();}
 update(route){if(this.applying)return;const link=route?journeyLink(route):'';if(this.location.hash===link){this.last=link;return;}this.history.pushState(null,'',link||this.location.pathname);this.last=link;}
 async navigate(route){if(this.applying)return false;this.applying=true;try{const accepted=await this.apply(route);if(!accepted){this.history.pushState(null,'',this.last||this.location.pathname);return false;}this.last=this.location.hash;return true;}finally{this.applying=false;}}
}
let active;
export function mountJourneyHistory(apply){
 active=new JourneyHistory({history:window.history,location:window.location,apply});
 window.addEventListener('popstate',()=>{const route=parseJourneyLink(location.hash);if(location.hash&& !route)return;active.serial=active.serial.then(()=>active.navigate(route)).catch(()=>{});});return active;
}
export function syncIncidentLocation({state,activePanel,authenticated}){
 if(!active||!authenticated||/^(loading|saving)/.test(state.phase))return;
 const item=state.item;if(activePanel!=='incidents'||!item||['list','idle','form'].includes(state.phase)){if(location.hash.startsWith('#incident/'))active.update(null);return;}
 let stage=state.phase.replace(/^(loading|saving)-/,'').split('-')[0];if(stage==='capability')stage='capabilities';if(stage==='ai'&&state.ai?.mode==='proposal')stage='proposal';if(!Object.hasOwn(stageTargets,stage))stage='detail';
 const current=parseJourneyLink(location.hash);const route={organization:item.organizationId,incident:item.id,stage};
 if(stage==='executions'&&current?.execution===state.executionRun?.id&&state.executionRun?.tasks.some(t=>t.id===current.task)){route.execution=current.execution;route.task=current.task;}
 active.update(route);
}
export function focusTaskLocation(run,task){if(active&&!active.applying)active.update({organization:run.organizationId,incident:run.incidentId,stage:'executions',execution:run.id,task});}

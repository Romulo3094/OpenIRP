export const canRecoverDraft=(row,identity,hash)=>Boolean(identity && row.owner===identity && row.hash===hash);
export function shouldRenew({ now, lastActivity, lastRenewal, visible }) {
  return visible && lastActivity > lastRenewal && now - lastActivity < 90000 && now - lastRenewal >= 60000;
}
// Form recovery lives only in memory, is identity/organization bound, and never replays a command.
export class SessionActivity {
  constructor(api) {
    this.api=api; this.identity=null; this.bound=null; this.pending=false; this.paused=false; this.lastActivity=0; this.lastRenewal=0; this.deadline=0; this.maximum=0; this.drafts=new Map();this.recovery=false;
    this.banner=document.createElement('div'); this.banner.className='session-warning'; this.banner.hidden=true; this.banner.setAttribute('role','status');
    this.message=document.createElement('span'); const extend=document.createElement('button'); extend.type='button'; extend.textContent='Continuar trabajando';
    extend.addEventListener('click',()=>{this.lastActivity=Date.now();void this.renew(true);});this.banner.append(this.message,extend);document.body.append(this.banner);
    for(const event of ['pointerdown','keydown','input']) document.addEventListener(event,e=>{if(e.isTrusted && this.identity) this.lastActivity=Date.now();},{capture:true,passive:true});
    document.addEventListener('input',e=>this.remember(e.target));
    document.addEventListener('click',e=>{if(e.target.closest('#home-logout,#logout'))this.drafts.clear();},true);
    this.observer=new MutationObserver(()=>this.offerRecovery());this.observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    setInterval(()=>void this.tick(),20000);
  }
  setIdentity(user,org) {
    const next=user?user+'/'+(org??''):null;
    if(next && this.bound && (user!==this.bound.split('/')[0] || (org && this.bound.split('/')[1] && org!==this.bound.split('/')[1])))this.drafts.clear();
    if(next&&org)for(const [id,row] of this.drafts)if(row.owner!==next)this.drafts.delete(id);
    const changed=this.identity!==next; this.identity=next;
    if(next){this.bound=next;if(changed){this.paused=false;this.deadline=0;this.maximum=0;void this.read();}}else this.banner.hidden=true;
  }
  remember(field) {
    const form=field.closest?.('form');
    if(!this.identity||!form?.id||!['impact-form','context-form','criticality-form','severity-form','incident-form'].includes(form.id)||['password','file','hidden'].includes(field.type)||!field.id)return;
    const row=this.drafts.get(form.id)??{owner:this.identity,hash:location.hash,fields:new Map()};
    const value=field.type==='checkbox'?field.checked:field.value;
    if(typeof value==='string'&&value.length>12000)return;
    row.fields.set(field.id,value);this.drafts.set(form.id,row);
  }
  prepareRecovery(){this.recovery=true;for(const [id] of this.drafts){if(!document.getElementById(id)?.getClientRects().length)this.drafts.delete(id);}}
  offerRecovery() {
    if(!this.identity||!this.recovery)return;
    for(const [id,row] of this.drafts) {
      const form=document.getElementById(id);if(!canRecoverDraft(row,this.identity,location.hash)||!form||!form.getClientRects().length||form.querySelector('.recover-draft'))continue;
      const differs=[...row.fields].some(([key,value])=>{const el=document.getElementById(key);return el&&value!==(el.type==='checkbox'?el.checked:el.value);});
      if(!differs)continue;
      const b=document.createElement('button');b.type='button';b.className='secondary recover-draft';b.textContent='Recuperar campos no guardados';
      b.addEventListener('click',()=>{for(const [key,value] of row.fields){const el=document.getElementById(key);if(!el||!form.contains(el)||el.disabled||el.readOnly)continue;if(el.type==='checkbox')el.checked=value;else el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));}b.remove();this.drafts.delete(id);});form.append(b);
    }
  }
  async pause(){this.paused=true;while(this.pending)await new Promise(resolve=>setTimeout(resolve,25));}
  async read(){const owner=this.identity;try{const data=await this.api.request('/api/auth/session');if(this.identity===owner){this.deadline=Date.parse(data.expiresAt);this.maximum=Date.parse(data.absoluteExpiresAt);}}catch{ /* Existing auth flow owns expiry. */ }}
  async renew(explicit=false){
    if(!this.identity||this.paused||this.pending||(!explicit&&!shouldRenew({now:Date.now(),lastActivity:this.lastActivity,lastRenewal:this.lastRenewal,visible:!document.hidden})))return;
    this.pending=true;const owner=this.identity;
    try{const data=await this.api.jsonCommand('/api/auth/session/activity','POST',{});if(owner!==this.identity)return;this.lastRenewal=Date.now();this.deadline=Date.parse(data.expiresAt);this.maximum=Date.parse(data.absoluteExpiresAt);this.banner.hidden=true;}
    catch{if(owner!==this.identity)return;this.message.textContent='No se pudo renovar la sesión. Guarda tu trabajo y comprueba tu conexión.';this.banner.hidden=false;}
    finally{this.pending=false;}
  }
  async tick(){
    if(!this.identity)return;
    await this.renew();
    if(!this.deadline)return;
    const left=Math.min(this.deadline,this.maximum)-Date.now();
    this.banner.hidden=left>120000;
    if(left<=120000)this.message.textContent=left<=0?'La sesión venció. Inicia sesión con la misma cuenta y vuelve al formulario para recuperar los campos no guardados.':this.maximum-Date.now()<=120000?'La sesión alcanzará su límite máximo. Guarda tu trabajo; deberás identificarte nuevamente.':'La sesión vencerá por inactividad en menos de dos minutos. Guarda o continúa trabajando.';
  }
}

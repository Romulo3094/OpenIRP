import {badge} from './workbench.js';
import {isUuid} from './home.js';
export function parseAccessLink(hash){
 const p=hash.split('/');if(p.length!==3||!['#invite','#reset'].includes(p[0])||!isUuid(p[1])||!/^[A-Za-z0-9_-]+$/.test(p[2])||p[2].length>3000||(p[0]==='#invite'&&p[2].length!==43))return null;
 return{kind:p[0].slice(1),id:p[1],token:p[2]};
}
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
const action=(text,fn)=>{const b=el('button',text);b.type='button';b.className='secondary';b.addEventListener('click',fn);return b;};
function field(form,name,label,type='text',required=false){const l=el('label',label),input=el('input');input.name=name;input.type=type;input.required=required;input.maxLength=type==='password'?128:254;if(type==='password'){input.autocomplete='new-password';input.minLength=12;}l.append(input);form.append(l);return input;}
const errorText=e=>e.status===503?'El servicio aún no está configurado. Contacta al administrador.':e.status===429?'Demasiados intentos. Espera antes de volver a consultar.':e.status===403?'Inicia sesión con la cuenta invitada o revisa los permisos.':e.status===409?'El registro ya cambió. Actualiza antes de continuar.':'No se confirmó la operación. Revisa el enlace, la contraseña y el estado antes de repetir.';

export function mountAccountAccess(api){
 const login=document.getElementById('login-form');
 const details=el('details');details.className='account-recovery';details.append(el('summary','¿Olvidaste tu contraseña?'));
 const form=el('form');form.className='maintenance-form';const email=field(form,'email','Correo de tu cuenta','email',true);
 const submit=el('button','Enviar instrucciones');submit.type='submit';const message=el('p');message.setAttribute('role','status');form.append(submit,message);details.append(form);login.after(details);
 form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;try{await api.jsonCommand('/api/access/recover','POST',{email:email.value});message.textContent='Si la cuenta está habilitada y el correo configurado, recibirás instrucciones. Revisa también la carpeta de correo no deseado.';}catch(error){message.textContent=errorText(error);}finally{submit.disabled=false;}});
 let dialog,generation=0;
 async function open(){
  const route=parseAccessLink(location.hash);if(!route)return;const current=++generation;dialog?.remove();
  dialog=el('dialog');dialog.className='access-dialog';const title=el('h2',route.kind==='invite'?'Aceptar invitación':'Restablecer contraseña');dialog.setAttribute('aria-labelledby','access-dialog-title');title.id='access-dialog-title';
  const note=el('p',route.kind==='invite'?'Consulta la organización y el rol. Si ya tienes cuenta, inicia sesión con ella y deja la contraseña vacía. Para una cuenta nueva define una contraseña.':'Define una contraseña nueva de 12 a 128 caracteres, con mayúscula, minúscula, número y símbolo.');
  const form=el('form');form.className='maintenance-form';const password=field(form,'newPassword','Contraseña nueva','password',route.kind==='reset');
  const confirm=field(form,'confirmPassword','Repite la contraseña','password',route.kind==='reset');
  const submit=el('button',route.kind==='invite'?'Aceptar invitación':'Cambiar contraseña');submit.type='submit';submit.className='primary';submit.disabled=route.kind==='invite';
  const message=el('p');message.setAttribute('role','status');
  const close=action('Volver al acceso',()=>{generation++;dialog.close();dialog.remove();document.getElementById('email')?.focus();});
  form.append(submit);dialog.append(title,note,form,message,close);dialog.addEventListener('cancel',e=>{if(close.disabled)e.preventDefault();});dialog.addEventListener('close',()=>{password.value=confirm.value='';document.getElementById('email')?.focus();});document.body.append(dialog);dialog.showModal();
  if(route.kind==='invite')try{
   const data=await api.jsonCommand('/api/access/invitations/context','POST',{invitationId:route.id,token:route.token,password:null});if(generation!==current)return;
   if(typeof data.organization!=='string'||typeof data.email!=='string'||!['OrgAdmin','Analyst','Viewer'].includes(data.role)||!Number.isFinite(Date.parse(data.expiresAt)))throw new Error('Invitación inválida.');
   const roles={OrgAdmin:'Administrador de organización',Analyst:'Analista',Viewer:'Lector'};
   note.textContent=`${data.organization} · ${roles[data.role]} · ${data.email}. Vence ${new Date(data.expiresAt).toLocaleString('es-CL')}. Si ya tienes cuenta, inicia sesión con ella y deja la contraseña vacía; para una cuenta nueva define una contraseña.`;submit.disabled=false;
  }catch(error){if(generation===current)message.textContent=errorText(error);}
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(password.value!==confirm.value){message.textContent='Las contraseñas no coinciden.';return;}submit.disabled=true;close.disabled=true;
   try{
    const body=route.kind==='invite'?{invitationId:route.id,token:route.token,password:password.value||null}:{userId:route.id,token:route.token,password:password.value};
    await api.jsonCommand('/api/access/'+(route.kind==='invite'?'invitations/accept':'reset'),'POST',body,()=>generation===current);
    if(generation!==current)return;form.hidden=true;message.textContent=route.kind==='invite'?'Invitación aceptada. Inicia sesión o actualiza tus organizaciones.':'Contraseña cambiada. Inicia sesión nuevamente.';
    password.value=confirm.value='';history.replaceState(null,'',location.pathname);
   }catch(error){if(generation===current){message.textContent=errorText(error);if(error.status&&error.status<500)submit.disabled=false;}}
   finally{close.disabled=false;}
  });
 }
 window.addEventListener('hashchange',()=>void open());void open();
 const reopen=action('Abrir el enlace de invitación o recuperación',()=>void open());reopen.hidden=!parseAccessLink(location.hash);details.after(reopen);
}

export class InvitationPanel{
 constructor(api,maintenance){this.api=api;this.maintenance=maintenance;this.generation=0;this.root=el('details');this.root.className='invitation-panel';this.root.hidden=true;this.root.append(el('summary','Invitaciones por correo'));this.content=el('div');this.root.append(this.content);maintenance.root.append(this.root);this.root.addEventListener('toggle',()=>{if(this.root.open)void this.load();});}
 sync(context,org){const key=context?.organizationRoles?.[org]==='OrgAdmin'?org:null;if(this.org===key)return;this.org=key;this.generation++;this.pending=false;this.root.hidden=!key;this.root.open=false;this.content.replaceChildren();}
 // El mantenedor avisa al terminar: abrir el panel durante su carga no debe dejarlo vacío.
 resume(){if(this.pending&&this.root.open)void this.load();}
 async load(skip=0){
  if(!this.org)return;
  if(this.maintenance.busy){if(!this.content.childElementCount){this.pending=true;this.content.replaceChildren(el('p','Consultando invitaciones…'));}return;}
  this.pending=false;const org=this.org,g=++this.generation;this.content.replaceChildren(el('p','Consultando invitaciones…'));
  try{
   const page=await this.api.request(`/api/organizations/${org}/invitations?skip=${skip}&limit=50`);if(g!==this.generation)return;
   if(!Array.isArray(page.items)||page.items.length>50||!(page.nextSkip===null||page.nextSkip===skip+50)||page.items.some(i=>i.organizationId!==org||!isUuid(i.id)||!Number.isSafeInteger(i.revision)||!['PENDING','ACCEPTED','REVOKED'].includes(i.status)||typeof i.email!=='string'))throw new Error('Listado inválido.');
   this.content.replaceChildren();const form=el('form');form.className='maintenance-form';const email=field(form,'invitationEmail','Correo de la persona invitada','email',true);
   const roleLabel=el('label','Rol en esta organización'),role=el('select');for(const [value,label]of Object.entries({Viewer:'Lector',Analyst:'Analista',OrgAdmin:'Administrador de organización'})){const option=el('option',label);option.value=value;role.append(option);}roleLabel.append(role);form.append(roleLabel);
   const reason=field(form,'invitationReason','Motivo de la invitación','text',true);reason.maxLength=2000;const submit=el('button','Enviar invitación por correo');submit.type='submit';submit.className='primary';const message=el('p');message.setAttribute('role','status');form.append(submit,message);this.content.append(form);
   form.addEventListener('input',()=>this.maintenance.dirty=true);
   form.addEventListener('submit',async e=>{e.preventDefault();if(this.maintenance.busy)return;submit.disabled=true;this.maintenance.busy=true;try{
    const body={email:email.value.trim(),role:role.value,reason:reason.value};const response=await this.api.jsonCommand(`/api/organizations/${org}/invitations`,'POST',body,()=>g===this.generation&&org===this.org);
    if(g!==this.generation)return;if(response?.invitation?.organizationId!==org||response.invitation.email!==body.email||response.invitation.role!==body.role||response.invitation.revision!==1||!isUuid(response.invitation.id)||!['Requested','Unconfirmed'].includes(response.delivery))throw new Error('Recibo inválido.');
    this.maintenance.dirty=false;form.reset();message.textContent=response.delivery==='Requested'?'El servidor SMTP aceptó la solicitud de envío. Actualiza el listado para consultar el estado.':'La invitación se creó, pero el envío no está confirmado. Actualiza; no repitas la creación. Puedes revocarla y emitir otra.';
   }catch(error){if(g===this.generation){message.textContent=errorText(error);if(error.status&&error.status<500)submit.disabled=false;}}finally{if(g===this.generation)this.maintenance.busy=false;}});
   const refresh=action('Actualizar invitaciones',()=>{if(this.maintenance.confirmLeave())void this.load(skip);});this.content.append(refresh);
   const labels={PENDING:'Pendiente de aceptación',ACCEPTED:'Aceptada',REVOKED:'Revocada'};
   for(const row of page.items){const section=el('section');section.className='maintenance-row';section.append(el('h3',row.email),badge(row.status==='PENDING'&&Date.parse(row.expiresAt)<Date.now()?'EXPIRED':row.status,row.status==='PENDING'&&Date.parse(row.expiresAt)<Date.now()?'Caducada':labels[row.status]),el('p',`${({OrgAdmin:'Administrador de organización',Analyst:'Analista',Viewer:'Lector'})[row.role]} · vence ${new Date(row.expiresAt).toLocaleString('es-CL')}`));if(row.status==='PENDING'){
    const form=el('form');const reason=field(form,'revokeReason','Motivo para revocar','text',true);reason.maxLength=2000;const revoke=el('button','Revocar invitación');revoke.type='submit';revoke.className='secondary ux-danger';const failure=el('p');failure.className='field-error';failure.setAttribute('role','alert');form.append(revoke,failure);form.addEventListener('input',()=>this.maintenance.dirty=true);form.addEventListener('submit',async e=>{e.preventDefault();if(this.maintenance.busy)return;revoke.disabled=true;this.maintenance.busy=true;try{await this.api.jsonCommand(`/api/organizations/${org}/invitations/${row.id}/revocations`,'POST',{expectedRevision:row.revision,reason:reason.value},()=>g===this.generation&&org===this.org);if(g===this.generation){this.maintenance.busy=false;this.maintenance.dirty=false;await this.load(skip);}}catch(error){if(g===this.generation)failure.textContent=errorText(error);}finally{if(g===this.generation)this.maintenance.busy=false;}});section.append(form);
   }this.content.append(section);}
   const previous=action('Página anterior',()=>{if(this.maintenance.confirmLeave())void this.load(Math.max(0,skip-50));});previous.disabled=skip===0;const next=action('Página siguiente',()=>{if(this.maintenance.confirmLeave())void this.load(page.nextSkip);});next.disabled=page.nextSkip===null;this.content.append(previous,next);
  }catch(error){if(g===this.generation){const failure=el('p',errorText(error));failure.setAttribute('role','alert');this.content.replaceChildren(failure);}}
 }
}

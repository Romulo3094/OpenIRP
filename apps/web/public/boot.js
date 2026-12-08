// A stable, small entry point catches missing modules before app.js can initialize.
export async function boot({load=()=>import('./app.js'),doc=document,win=window,timeoutMs=20000}={}){
 const checking=doc.getElementById('checking'),error=doc.getElementById('boot-error');
 const remove=()=>{win.removeEventListener('error',earlyError);win.removeEventListener('unhandledrejection',earlyError);};
 const fail=()=>{
  if(!checking||checking.hidden)return;
  checking.hidden=true;error.hidden=false;
  doc.getElementById('boot-error-message').textContent='No pudimos cargar los componentes o comprobar la sesión. Reintenta la carga. Si persiste, reinicia el frontend y comprueba que la API esté disponible. No se enviaron credenciales automáticamente.';
  doc.getElementById('boot-retry').focus();win.clearTimeout(timer);remove();
 };
 const earlyError=()=>fail();
 const timer=win.setTimeout(fail,timeoutMs);
 doc.getElementById('boot-retry').addEventListener('click',()=>win.location.reload());
 doc.addEventListener('openirp:startup-complete',()=>{win.clearTimeout(timer);error.hidden=true;remove();},{once:true});
 win.addEventListener('error',earlyError);win.addEventListener('unhandledrejection',earlyError);
 try{await load();}catch{fail();}
}
if(typeof document!=='undefined'&&typeof window!=='undefined')void boot();

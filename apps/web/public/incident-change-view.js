const $=id=>document.getElementById(id);
const text=(id,value)=>{$(id).textContent=value;};
const editable=s=>['change','saving-change'].includes(s.phase);
export class IncidentChangeView {
  constructor(view){
    this.view=view;this.key='';
    $('detail-edit').addEventListener('click',()=>void view.controller.beginChange('edit'));
    $('detail-assign').addEventListener('click',()=>void view.controller.beginChange('assignment'));
    $('change-categories-more').addEventListener('click',()=>void view.controller.categories());
    $('assignee-more').addEventListener('click',()=>void view.controller.assignees());
    $('assignee-refresh').addEventListener('click',()=>void view.controller.assignees(true));
    $('change-check').addEventListener('click',()=>void view.controller.latest());
    $('change-reload').addEventListener('click',()=>void view.controller.beginChange(view.state.changeMode));
    $('incident-change-form').addEventListener('submit',event=>{event.preventDefault();void this.submit();});
    for(const id of ['change-title','change-description','change-category','change-assignee','change-reason'])$(id).addEventListener('input',()=>this.error(id));
  }
  error(id,message=''){$(id).setAttribute('aria-invalid',String(!!message));text(id+'-error',message);$(id+'-error').hidden=!message;}
  dirty(){
    const s=this.view.state;if(!editable(s)||!s.editBase)return false;
    const b=s.editBase;
    return !!$('change-reason').value || (s.changeMode==='edit'?$('change-title').value!==b.title||$('change-description').value!==(b.description??'')||$('change-category').value!==b.categoryId:$('change-assignee').value!==(b.assignedMembershipId??''));
  }
  confirmLeave(){return !this.view.saving&&(!this.dirty()||window.confirm('Se descartarán los cambios que aún no has guardado. ¿Quieres continuar?'));}
  async submit(){
    const s=this.view.state;if(s.phase!=='change'||s.conflict||s.uncertain)return;
    const fields={reason:$('change-reason').value};let first=null;
    const check=(id,message)=>{this.error(id,message);if(message&&!first)first=id;};
    if(s.changeMode==='edit'){
      fields.title=$('change-title').value;fields.categoryId=$('change-category').value;fields.description=$('change-description').value||null;
      check('change-title',!fields.title.trim()||fields.title.length>200?'Escribe un título de hasta 200 caracteres.':'');
      check('change-category',fields.categoryId!==s.editBase.categoryId&&!s.categories.some(c=>c.id===fields.categoryId)?'Conserva la categoría actual o selecciona una categoría disponible.':'');
      check('change-description',fields.description?.length>4000?'Usa hasta 4000 caracteres.':'');
    }else{
      const value=$('change-assignee').value;fields.assignedMembershipId=value===''?null:value;
      check('change-assignee',value!==''&&!s.candidates.some(c=>c.membershipId===value)?'Selecciona un responsable disponible o Sin responsable.':'');
    }
    check('change-reason',!fields.reason.trim()||fields.reason.length>2000?'Explica el motivo del cambio, hasta 2000 caracteres.':'');
    if(first){$(first).focus();return;}
    const same=s.changeMode==='edit'?fields.title.trim()===s.editBase.title&&fields.categoryId===s.editBase.categoryId&&fields.description===s.editBase.description:fields.assignedMembershipId===s.editBase.assignedMembershipId;
    if(same){text('change-notice','No has cambiado la información seleccionada.');$('change-notice').hidden=false;return;}
    await this.view.controller.change(fields);
  }
  render(s){
    const visible=editable(s),saving=s.phase==='saving-change',locked=saving||s.conflict||s.uncertain;
    $('incident-change').hidden=!visible;
    const terminal=s.item&&['CLOSED','DISCARDED'].includes(s.item.status);
    for(const id of ['detail-edit','detail-assign'])$(id).hidden=s.phase!=='detail'||terminal;
    if(s.phase==='loading-change'){
      $('incident-feedback').hidden=false;text('incident-feedback','Consultando la revisión y los permisos actuales…');
      $('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;
    }
    if(!visible){this.key='';this.assigneeSelection='';this.categorySelection='';$('incident-change-form').reset();$('change-assignee').replaceChildren();$('change-category').replaceChildren();for(const id of ['change-title','change-description','change-category','change-assignee','change-reason'])this.error(id);$('change-latest').hidden=true;for(const id of ['latest-heading','latest-title','latest-description','latest-assigned','latest-category'])text(id,'');return;}
    $('incident-new').hidden=true;$('incident-refresh').hidden=true;$('incident-back').hidden=false;$('incident-back').disabled=saving;
    text('incident-title',s.changeMode==='edit'?'Editar incidente':'Cambiar responsable');text('incident-subtitle','Revisa la información, explica el motivo y confirma el cambio.');
    text('change-revision',`Estás modificando la revisión ${s.editBase.revision}. Si otra persona hace cambios, deberás revisarlos antes de guardar.`);
    $('change-details').hidden=s.changeMode!=='edit';$('change-assignment').hidden=s.changeMode!=='assignment';
    const key=[s.organization,s.editBase.id,s.editBase.revision,s.changeMode].join('/');
    if(key!==this.key){
      $('incident-change-form').reset();$('change-title').value=s.editBase.title;$('change-description').value=s.editBase.description??'';
      this.key=key;
      this.categorySelection=s.editBase.categoryId;this.assigneeSelection=s.editBase.assignedMembershipId??'';
    }else{this.categorySelection=$('change-category').value;this.assigneeSelection=$('change-assignee').value;}
    const categories=[...s.categories];if(!categories.some(c=>c.id===s.editBase.categoryId))categories.unshift({id:s.editBase.categoryId,name:`Categoría actual · ${s.editBase.categoryId} (conservar)`});
    $('change-category').replaceChildren(...categories.map(c=>new Option(c.name,c.id)));$('change-category').value=this.categorySelection;
    const choices=[new Option('Selecciona una opción','__choose__'),new Option('Sin responsable',''),...s.candidates.map(c=>new Option(`${c.email} · ${c.role==='OrgAdmin'?'Administrador':'Analista'}`,c.membershipId))];
    if(this.assigneeSelection&&!s.candidates.some(c=>c.membershipId===this.assigneeSelection))choices.push(new Option(`Selección previa · ${this.assigneeSelection} (verifica disponibilidad)`,this.assigneeSelection));
    $('change-assignee').replaceChildren(...choices);$('change-assignee').value=this.assigneeSelection;
    $('change-details').disabled=saving;$('change-assignment').disabled=saving;for(const id of ['change-title','change-description','change-reason'])$(id).readOnly=locked;
    $('change-category').disabled=locked||s.catalogLoading;$('change-assignee').disabled=locked||s.candidateLoading;
    $('assignee-more').hidden=s.candidateNextSkip===null;$('assignee-more').disabled=locked||s.candidateLoading;$('assignee-refresh').disabled=locked||s.candidateLoading;
    $('change-categories-more').hidden=s.categoryNextSkip===null&&s.catalogError===null;$('change-categories-more').disabled=locked||s.catalogLoading;
    text('change-catalog-status',s.catalogLoading?'Consultando categorías…':s.catalogError!==null?'No se pudieron cargar otras categorías. Puedes conservar la categoría actual.':'Puedes conservar la categoría actual, aunque ya no esté activa.');
    text('assignee-status',s.candidateLoading?'Consultando responsables activos…':s.candidateError!==null?'No pudimos consultar responsables. Pulsa Actualizar responsables.':'Solo se muestran administradores y analistas activos disponibles en esta organización.');
    $('change-save').disabled=locked||s.catalogLoading||s.candidateLoading||s.changeMode==='assignment'&&s.candidateError!==null;
    text('change-save',saving?'Guardando…':'Guardar cambios');text('change-status',saving?'Espera la confirmación; no vuelvas a enviar los cambios.':s.latestLoading?'Consultando la versión actual…':s.latestError!==null?'No pudimos consultar la versión actual. Intenta nuevamente.':'');
    const message=s.conflict?'Otra persona modificó el incidente o cambió su contexto. No se guardaron tus cambios. Consulta la versión actual y decide cómo continuar.':s.uncertain?'No pudimos confirmar si el cambio se guardó. Consulta la versión actual antes de continuar; no se reenviará automáticamente.':s.errorStatus===400?'No se pudo validar el cambio. Revisa los campos y actualiza las opciones si es necesario.':s.errorStatus!==null?'No pudimos completar la operación. Revisa la información antes de continuar.':'';
    text('change-notice',message);$('change-notice').hidden=!message;$('change-conflict').hidden=!(s.conflict||s.uncertain);
    $('change-check').disabled=s.latestLoading;$('change-reload').disabled=s.latestLoading;
    $('change-latest').hidden=!s.latest;
    if(s.latest){text('latest-heading',`Versión actual · revisión ${s.latest.revision}`);text('latest-title',s.latest.title);text('latest-description',s.latest.description||'Sin descripción.');text('latest-assigned',`Responsable · ${s.latest.assignedMembershipId??'Sin responsable'}`);text('latest-category',`Categoría · ${s.latest.categoryId}`);}
  }
}

const messages={smtp_not_configured:'El correo SMTP aún no está configurado. Contacta al administrador.',invalid_invitation_link:'La invitación venció, fue revocada o ya se utilizó.',sign_in_invited_account:'Inicia sesión con la cuenta a la que se envió la invitación.',invitation_already_pending:'Ya existe una invitación pendiente. Consúltala antes de emitir otra.',membership_already_exists:'La cuenta ya tiene una membresía. Adminístrala desde la organización.',playbook_approval_step_requires_control:'Los pasos que requieren aprobación necesitan al menos un control obligatorio antes de enviarse a revisión o publicarse.',invalid_playbook_step_control:'Revisa los controles obligatorios de los pasos: textos breves y palabras tomadas del propio control.',invalid_reset_link_or_password:'Revisa el enlace y los requisitos de la contraseña.',ai_disabled:'La asistencia local está deshabilitada. Puedes continuar manualmente.',ai_context_too_large:'El contexto supera el límite del modelo. Revisa el contenido de la consulta.',ai_timeout:'El modelo local tardó más de lo permitido. La consulta no está confirmada.',ai_busy:'El modelo está atendiendo otra consulta. Espera antes de consultar de nuevo.'};
export function apiFailureMessage(status,code){
 if(Object.hasOwn(messages,code))return messages[code];
 if(status===401)return 'Tu sesión finalizó. Inicia sesión nuevamente.';
 if(status===403)return 'Tu cuenta no tiene permiso para esta operación en la organización.';
 if(status===404)return 'El registro no está disponible en este contexto.';
 if(status===409)return 'Los datos o requisitos cambiaron. Actualiza y revisa antes de guardar.';
 if(status===400||status===422)return 'Revisa los campos y los requisitos de la operación.';
 if(status===413)return 'El contenido supera el tamaño admitido.';
 if(status===415)return 'El formato del contenido no está admitido.';
 if(status===429)return 'Se alcanzó el límite de intentos. Espera antes de continuar.';
 return 'No se pudo confirmar la operación. Comprueba el estado antes de repetirla.';
}

// Keep only recognized field paths. Server strings are never rendered as instructions.
export function draftValidationIssues(errors){
 if(!errors||typeof errors!=='object'||Array.isArray(errors))return [];
 const fields={title:'title',categoryid:'categoryId',objective:'objective',instructions:'instructions',code:'code',position:'position',phase:'phase',isrequired:'isRequired',requiresapproval:'requiresApproval',requiresevidence:'requiresEvidence',predecessorcode:'predecessorCode',successorcode:'successorCode',capabilityid:'capabilityId',stepcode:'stepCode',level:'level'};
 const groups={steps:new Set(['code','position','phase','instructions','isRequired','requiresApproval','requiresEvidence']),dependencies:new Set(['predecessorCode','successorCode']),requirements:new Set(['capabilityId','stepCode','level'])};
 const found=[];
 for(const key of Object.keys(errors).slice(0,100)){
  const path=key.replace(/^\$\./,'').replace(/^content\./i,'');
  const row=/^(steps|dependencies|requirements)\[(\d{1,3})\]\.([a-z]+)$/i.exec(path);
  if(row){const section=row[1].toLowerCase(),field=fields[row[3].toLowerCase()],rowIndex=Number(row[2]);if(rowIndex<500&&groups[section].has(field))found.push({section,rowIndex,field,message:'Revisa este campo. El servidor rechazó el valor enviado.'});}
  else{const field=fields[path.toLowerCase()];if(['title','categoryId','objective','instructions'].includes(field))found.push({field,message:'Revisa este campo. El servidor rechazó el valor enviado.'});}
 }
 return found;
}

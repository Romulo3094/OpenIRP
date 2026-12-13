import {blockerLabels} from './incident-workflow-api.js';
import {isUuid,statusLabels,severityLabels} from './home.js';
export function validateIncidentReport(report,item,role){
 if(report?.schemaVersion!=='openirp-incident-report-v1'||report.organizationId!==item.organizationId||report.incidentId!==item.id||report.revision!==item.revision||report.incident?.id!==item.id||report.incident?.organizationId!==item.organizationId||report.incident?.revision!==item.revision||typeof report.organization!=='string'||!Number.isFinite(Date.parse(report.generatedAt))||report.certifiesClosure!==false||report.scope!=='AUTHORIZED_METADATA_NO_FILE_BYTES_NO_AI_ORIGINALS'||typeof report.riskAcceptanceCurrent!=='boolean'||!Array.isArray(report.closureBlockers)||report.closureBlockers.some(b=>typeof b!=='string'))throw new Error('Informe no confirmado.');
 for(const key of ['history','evidence','executions'])if(!Array.isArray(report[key])||report[key].length>(key==='executions'?100:500)||typeof report[key+'Truncated']!=='boolean')throw new Error('Informe incompleto.');
 let revision=0;for(const row of report.history){if(!Number.isSafeInteger(row.revision)||row.revision<=revision||row.revision>item.revision||typeof row.actor!=='string'||typeof row.action!=='string'||!Number.isFinite(Date.parse(row.occurredAt)))throw new Error('Historial inválido.');revision=row.revision;}
 for(const row of report.evidence)if(!isUuid(row.id)||typeof row.title!=='string'||!['INTERNAL','CONFIDENTIAL','RESTRICTED'].includes(row.classification)||(row.classification==='RESTRICTED'&&role!=='OrgAdmin'))throw new Error('Evidencia fuera del ámbito.');
 if(new Set(report.evidence.map(e=>e.id)).size!==report.evidence.length||new Set(report.executions.map(e=>e.id)).size!==report.executions.length)throw new Error('Registros repetidos.');
 return report;
}
export const escapeReport=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function reportHtml(report){
 const e=escapeReport,table=(headers,rows)=>{
  const title=({'Dato':'Datos del incidente','Revisión':'Cronología','Título':'Índice de evidencias autorizadas','Playbook':'Ejecuciones'})[headers[0]];
  const body=rows.length?rows.map(row=>'<tr>'+row.map(cell=>'<td>'+e(cell)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'">Sin registros en esta sección.</td></tr>';
  return '<div class="report-table" tabindex="0" role="region" aria-label="'+e(title)+'"><table><caption>'+e(title)+'</caption><thead><tr>'+headers.map(h=>'<th scope="col">'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
 };
 const i=report.incident;
 return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>Informe OpenIRP</title><style>body{font:15px system-ui;color:#122d50;max-width:1100px;margin:32px auto;padding:20px}table{border-collapse:collapse;width:100%;margin:20px 0}td,th{border:1px solid #ccd5e4;padding:9px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#edf2fb}p,td{white-space:pre-wrap}@media print{body{margin:0;padding:0;font-size:10pt}thead{display:table-header-group}tr{break-inside:avoid}h2{break-after:avoid}}body{overflow-wrap:anywhere}.report-table{max-width:100%;overflow-x:auto;margin:20px 0}.report-table table{margin:0;min-width:640px}.report-table caption{text-align:left;font-weight:600;padding:8px 0}@media print{.report-table{overflow:visible;margin:12px 0}.report-table table{min-width:0}.report-table thead{display:table-header-group}}</style><h1>'+e(i.title)+'</h1><p>'+e(report.organization)+' · Revisión '+e(report.revision)+' · Generado '+e(new Date(report.generatedAt).toLocaleString('es-CL'))+'</p><p>Snapshot autorizado. No certifica eficacia técnica ni autoriza cierre. Usa Imprimir / Guardar como PDF del navegador para obtener una copia PDF.</p>'+
 table(['Dato','Valor'],[['Estado',statusLabels[i.status]??i.status],['Severidad',severityLabels[i.severity]??'Pendiente de evaluación'],['Responsable',i.assignedDisplay??'Sin asignación'],['Categoría',i.categoryName??i.categoryId],['Descripción',i.description],['Resolución',i.resolution],['Aceptación vigente de riesgo',report.riskAcceptanceCurrent?'Sí':'No']])+
 '<h2>Cronología</h2>'+table(['Revisión','Fecha','Acción','Autor','Motivo'],report.history.map(h=>[h.revision,new Date(h.occurredAt).toLocaleString('es-CL'),h.action,h.actor,h.reason]))+(report.historyTruncated?'<p>Historial parcial: se muestran los primeros 500 eventos. Consulta el historial paginado para completar la revisión.</p>':'')+
 '<h2>Índice de evidencias autorizadas</h2><p>No incluye bytes de archivos ni contenido original de IA. Retirada no significa borrado físico.</p>'+table(['Título','Tipo','Clasificación','Estado'],report.evidence.map(x=>[x.title,x.kind,x.classification,x.status]))+(report.evidenceTruncated?'<p>Índice parcial: primeros 500 registros autorizados.</p>':'')+
 '<h2>Ejecuciones</h2>'+table(['Playbook','Estado','Inicio'],report.executions.map(x=>[x.title,x.status,new Date(x.createdAt).toLocaleString('es-CL')]))+(report.executionsTruncated?'<p>Lista parcial: primeras 100 ejecuciones.</p>':'')+'<h2>Condiciones de cierre</h2><p>'+e(report.closureBlockers.length?report.closureBlockers.map(b=>blockerLabels[b]??'Existe otro requisito del servidor; consulta el diagnóstico vigente.').join('\n'):'Sin bloqueos administrativos en el snapshot consultado; revisar el contexto vigente antes de cerrar.')+'</p></html>';
}
export function mountIncidentReport(view){
 const details=document.createElement('details');details.className='incident-report';const summary=document.createElement('summary');summary.textContent='Exportar informe del incidente';details.append(summary);
 const note=document.createElement('p');note.textContent='Exporta la revisión consultada y solo los metadatos autorizados. El archivo puede contener información confidencial de tu organización.';details.append(note);
 const message=document.createElement('p');message.setAttribute('role','status');
 for(const [format,label]of [['html','Informe para imprimir / PDF'],['json','Datos del informe (JSON)']]){const button=document.createElement('button');button.type='button';button.className='secondary report-export';button.textContent=label;button.addEventListener('click',async()=>{
  const item=view.state.item;if(!item||view.saving)return;for(const b of details.querySelectorAll('button'))b.disabled=true;
  try{const report=await view.controller.api.request(`/api/organizations/${item.organizationId}/incidents/${item.id}/report?revision=${item.revision}`);
   if(view.state.item?.id!==item.id||view.state.item?.organizationId!==item.organizationId||view.state.item?.revision!==item.revision)throw new Error('Detalle cambiado.');
   const role=view.reportRole;
   validateIncidentReport(report,item,role);const blob=new Blob([format==='html'?reportHtml(report):JSON.stringify(report,null,2)],{type:format==='html'?'text/html;charset=utf-8':'application/json'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`OpenIRP-${item.id}-r${item.revision}.${format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Informe generado desde la revisión '+item.revision+'.';
  }catch(error){message.textContent=error.status===409?'El incidente cambió. Actualiza el detalle antes de exportar.':'No se pudo confirmar el informe. Comprueba el detalle y los permisos.';}
  finally{for(const b of details.querySelectorAll('button'))b.disabled=false;}
 });details.append(button);}
 details.append(message);document.getElementById('detail-title').parentElement.append(details);
}
